"use strict";
var __createBinding = (this && this.__createBinding) || (Object.create ? (function(o, m, k, k2) {
    if (k2 === undefined) k2 = k;
    var desc = Object.getOwnPropertyDescriptor(m, k);
    if (!desc || ("get" in desc ? !m.__esModule : desc.writable || desc.configurable)) {
      desc = { enumerable: true, get: function() { return m[k]; } };
    }
    Object.defineProperty(o, k2, desc);
}) : (function(o, m, k, k2) {
    if (k2 === undefined) k2 = k;
    o[k2] = m[k];
}));
var __setModuleDefault = (this && this.__setModuleDefault) || (Object.create ? (function(o, v) {
    Object.defineProperty(o, "default", { enumerable: true, value: v });
}) : function(o, v) {
    o["default"] = v;
});
var __importStar = (this && this.__importStar) || (function () {
    var ownKeys = function(o) {
        ownKeys = Object.getOwnPropertyNames || function (o) {
            var ar = [];
            for (var k in o) if (Object.prototype.hasOwnProperty.call(o, k)) ar[ar.length] = k;
            return ar;
        };
        return ownKeys(o);
    };
    return function (mod) {
        if (mod && mod.__esModule) return mod;
        var result = {};
        if (mod != null) for (var k = ownKeys(mod), i = 0; i < k.length; i++) if (k[i] !== "default") __createBinding(result, mod, k[i]);
        __setModuleDefault(result, mod);
        return result;
    };
})();
Object.defineProperty(exports, "__esModule", { value: true });
exports.DOMAIN_WEIGHT = void 0;
exports.domainWeightPoints = domainWeightPoints;
exports.irreversibilityPoints = irreversibilityPoints;
exports.intentConfidencePoints = intentConfidencePoints;
exports.historicalImportancePoints = historicalImportancePoints;
exports.frequencyPenaltyPoints = frequencyPenaltyPoints;
exports.scoreDecisionSeverityAsync = scoreDecisionSeverityAsync;
exports.scoreDecisionSeverity = scoreDecisionSeverity;
const fs = __importStar(require("node:fs/promises"));
const impactRadius_js_1 = require("../candidate/impactRadius.js");
const fingerprint_js_1 = require("../fingerprint.js");
const paths_js_1 = require("../paths.js");
/**
 * Domain Weight (优化.md Severity 维度 1) — most important.
 */
exports.DOMAIN_WEIGHT = {
    security: 40,
    database: 30,
    authentication: 35,
    architecture: 35,
    api_contract: 30,
    deployment: 25,
    cache: 20,
    dependency: 15,
    config: 10,
    ui: 0,
    other: 10,
};
function domainWeightPoints(domain) {
    return exports.DOMAIN_WEIGHT[domain] ?? exports.DOMAIN_WEIGHT.other ?? 10;
}
function irreversibilityPoints(args) {
    if (args.largeDeletion) {
        return 50;
    }
    if (args.domain === 'ui' || args.affectedFiles.every((f) => /\.(css|scss|sass|less|svg)$/i.test(f))) {
        return 0;
    }
    if (args.domain === 'database') {
        return args.beforeLabel !== 'none' && args.afterLabel !== 'none' ? 30 : 25;
    }
    if (args.domain === 'authentication') {
        return 30;
    }
    if (args.domain === 'deployment') {
        return 20;
    }
    if (args.afterLabel === 'none' && args.beforeLabel !== 'none') {
        return 40;
    }
    return 10;
}
function intentConfidencePoints(args) {
    const text = (args.userIntentText ?? '').toLowerCase();
    if (text) {
        const needles = [args.domain, args.afterLabel, 'postgres', 'mysql', 'auth', 'oauth', 'redis', 'docker'];
        if (needles.some((n) => n && n !== 'none' && text.includes(n.toLowerCase()))) {
            return 30;
        }
        return 20;
    }
    if (args.aiDriven) {
        return 10;
    }
    return 0;
}
/** Uses normalized conflict component 0–100. */
function historicalImportancePoints(normalizedConflict) {
    if (normalizedConflict >= 90) {
        return 30;
    }
    if (normalizedConflict >= 50) {
        return 20;
    }
    return 0;
}
/**
 * FrequencyPenalty (微调 §4): same domain churned >5 times in 30 days → −20.
 * First change stays important; repeated noise should not keep alarming.
 */
async function frequencyPenaltyPoints(workspaceRoot, domain, windowDays = 30, threshold = 5) {
    try {
        const dir = (0, paths_js_1.decisionEventsTransitionsDir)(workspaceRoot);
        const files = await fs.readdir(dir);
        const cutoff = Date.now() - windowDays * 24 * 60 * 60 * 1000;
        let count = 0;
        for (const f of files) {
            if (!f.endsWith('.json')) {
                continue;
            }
            try {
                const text = await fs.readFile(`${dir}/${f}`, 'utf8');
                const ev = JSON.parse(text);
                if (ev.domain !== domain) {
                    continue;
                }
                const ts = Date.parse(ev.timestamp);
                if (Number.isFinite(ts) && ts >= cutoff) {
                    count += 1;
                }
            }
            catch {
                /* skip */
            }
        }
        if (count > threshold) {
            return { penalty: -20, count };
        }
        return { penalty: 0, count };
    }
    catch {
        return { penalty: 0, count: 0 };
    }
}
function mapSeverity(total) {
    if (total < 30) {
        return 'LOW';
    }
    if (total < 60) {
        return 'NORMAL';
    }
    if (total < 85) {
        return 'HIGH';
    }
    return 'CRITICAL';
}
/**
 * Severity = Domain + BlastRadius + Irreversibility + Intent + Historical + FrequencyPenalty
 * LOW 0-30 · NORMAL 30-60 · HIGH 60-85 · CRITICAL 85+
 */
async function scoreDecisionSeverityAsync(input) {
    const { candidate } = input;
    const beforeLabel = (0, fingerprint_js_1.domainLabel)(candidate.before);
    const afterLabel = (0, fingerprint_js_1.domainLabel)(candidate.after);
    const reasons = [];
    const domain = domainWeightPoints(candidate.domain);
    reasons.push(`domain_weight(${candidate.domain})=${domain}`);
    const modules = input.moduleCount ??
        Math.max(1, new Set(candidate.affectedFiles.map((f) => f.replace(/\\/g, '/').split('/')[0] ?? f)).size);
    const blast = (0, impactRadius_js_1.blastRadiusPoints)(modules);
    reasons.push(`blast_radius(modules=${modules})=${blast}`);
    const irrev = irreversibilityPoints({
        domain: candidate.domain,
        beforeLabel,
        afterLabel,
        largeDeletion: input.largeDeletion,
        affectedFiles: candidate.affectedFiles,
    });
    reasons.push(`irreversibility=${irrev}`);
    const intent = intentConfidencePoints({
        userIntentText: input.userIntentText,
        aiDriven: input.aiDriven,
        domain: candidate.domain,
        afterLabel,
    });
    reasons.push(`intent_confidence=${intent}`);
    const hist = historicalImportancePoints(candidate.breakdown.historical_conflict);
    reasons.push(`historical_importance=${hist}`);
    let frequency_penalty = 0;
    if (input.workspaceRoot) {
        const freq = await frequencyPenaltyPoints(input.workspaceRoot, candidate.domain);
        frequency_penalty = freq.penalty;
        if (freq.count > 0) {
            reasons.push(`frequency(count=${freq.count},30d)=${frequency_penalty}`);
        }
    }
    const total = Math.max(0, domain + blast + irrev + intent + hist + frequency_penalty);
    const breakdown = {
        domain_weight: domain,
        blast_radius: blast,
        irreversibility: irrev,
        intent_confidence: intent,
        historical_importance: hist,
        frequency_penalty,
        total,
    };
    return {
        severity: mapSeverity(breakdown.total),
        score: breakdown.total,
        breakdown,
        reasons,
    };
}
/** Sync wrapper — no frequency lookup (penalty=0). Prefer async when workspaceRoot known. */
function scoreDecisionSeverity(input) {
    const { candidate } = input;
    const beforeLabel = (0, fingerprint_js_1.domainLabel)(candidate.before);
    const afterLabel = (0, fingerprint_js_1.domainLabel)(candidate.after);
    const reasons = [];
    const domain = domainWeightPoints(candidate.domain);
    reasons.push(`domain_weight(${candidate.domain})=${domain}`);
    const modules = input.moduleCount ??
        Math.max(1, new Set(candidate.affectedFiles.map((f) => f.replace(/\\/g, '/').split('/')[0] ?? f)).size);
    const blast = (0, impactRadius_js_1.blastRadiusPoints)(modules);
    reasons.push(`blast_radius(modules=${modules})=${blast}`);
    const irrev = irreversibilityPoints({
        domain: candidate.domain,
        beforeLabel,
        afterLabel,
        largeDeletion: input.largeDeletion,
        affectedFiles: candidate.affectedFiles,
    });
    reasons.push(`irreversibility=${irrev}`);
    const intent = intentConfidencePoints({
        userIntentText: input.userIntentText,
        aiDriven: input.aiDriven,
        domain: candidate.domain,
        afterLabel,
    });
    reasons.push(`intent_confidence=${intent}`);
    const hist = historicalImportancePoints(candidate.breakdown.historical_conflict);
    reasons.push(`historical_importance=${hist}`);
    const total = domain + blast + irrev + intent + hist;
    const breakdown = {
        domain_weight: domain,
        blast_radius: blast,
        irreversibility: irrev,
        intent_confidence: intent,
        historical_importance: hist,
        frequency_penalty: 0,
        total,
    };
    return {
        severity: mapSeverity(breakdown.total),
        score: breakdown.total,
        breakdown,
        reasons,
    };
}
