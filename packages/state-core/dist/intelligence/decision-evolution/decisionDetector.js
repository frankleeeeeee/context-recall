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
exports.detectPendingDecisionsAsync = detectPendingDecisionsAsync;
exports.detectPendingDecisions = detectPendingDecisions;
const decisionGenerator_js_1 = require("./decisionGenerator.js");
const candidateGenerator_js_1 = require("./candidate/candidateGenerator.js");
const impactRadius_js_1 = require("./candidate/impactRadius.js");
const severityEngine_js_1 = require("./severity/severityEngine.js");
const types_js_1 = require("./types.js");
const severity_js_1 = require("./severity.js");
const io_js_1 = require("../dimensions/io.js");
const path = __importStar(require("node:path"));
const paths_js_1 = require("../paths.js");
const paths_js_2 = require("./paths.js");
const evidenceBuilder_js_1 = require("./evidence/evidenceBuilder.js");
function makePendingId(domain) {
    return `pd_${domain}_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 5)}`;
}
async function persistObservedCandidate(workspaceRoot, candidate, severity) {
    const dir = path.join((0, paths_js_1.contoraRoot)(workspaceRoot), 'lifecycle', 'observed-candidates');
    await (0, io_js_1.writeJsonFile)(path.join(dir, `${candidate.id}.json`), {
        ...candidate,
        severity_preview: severity,
        reasons: candidate.reasons.map((r) => r.detail),
    });
}
async function candidateToPending(candidate, opts) {
    if (candidate.tier === 'ignore') {
        return null;
    }
    const evidenceBundle = candidate.evidence && candidate.evidence.length
        ? {
            schema: 'decision_evidence.v1',
            candidate_id: candidate.id,
            domain: candidate.domain,
            summary: `Candidate ${candidate.domain}: ${candidate.transition_label} (score ${candidate.candidate_score})`,
            evidence: candidate.evidence,
            created_at: candidate.created_at,
        }
        : (0, evidenceBuilder_js_1.buildDecisionEvidence)({ ...candidate, evidence: undefined });
    const evidence = evidenceBundle;
    await (0, io_js_1.writeJsonFile)((0, paths_js_2.evidencePath)(opts.workspaceRoot, candidate.id), evidence).catch(() => undefined);
    const moduleCount = await (0, impactRadius_js_1.resolveImpactModuleCount)(opts.workspaceRoot, candidate.affectedFiles, candidate.domain);
    const severityResult = await (0, severityEngine_js_1.scoreDecisionSeverityAsync)({
        candidate,
        userIntentText: opts.userIntentText,
        aiDriven: opts.aiDriven,
        largeDeletion: opts.largeDeletion,
        workspaceRoot: opts.workspaceRoot,
        moduleCount,
    });
    if (candidate.tier === 'observe' && severityResult.severity === 'LOW') {
        return null;
    }
    if (!(0, severity_js_1.shouldSurfacePending)(severityResult.severity) && candidate.tier !== 'candidate') {
        return null;
    }
    if (severityResult.severity === 'LOW') {
        return null;
    }
    const syntheticTransition = {
        schema: 'state_transition.v1',
        id: candidate.transition_id ?? `st_from_${candidate.id}`,
        type: 'state_transition',
        domain: candidate.domain,
        before: candidate.before,
        after: candidate.after,
        affectedFiles: candidate.affectedFiles,
        sessionId: candidate.sessionId,
        timestamp: candidate.created_at,
        score: candidate.candidate_score,
    };
    const summary = (0, decisionGenerator_js_1.generatePendingSummary)(syntheticTransition);
    const evidenceLines = (0, evidenceBuilder_js_1.formatEvidenceLines)(evidence);
    summary.possibleWhy = [summary.possibleWhy, ...evidenceLines.slice(0, 3)].filter(Boolean).join(' · ');
    return {
        schema: types_js_1.PENDING_DECISION_SCHEMA,
        id: makePendingId(candidate.domain),
        trigger: candidate.reasons[0]?.detail ?? `${candidate.domain} candidate`,
        domain: candidate.domain,
        confidence: candidate.confidence,
        score: candidate.candidate_score,
        severity: severityResult.severity,
        status: 'waiting_review',
        transition_id: candidate.transition_id ?? syntheticTransition.id,
        generatedSummary: summary,
        before: candidate.before,
        after: candidate.after,
        affectedFiles: candidate.affectedFiles,
        created_at: candidate.created_at,
        updated_at: candidate.created_at,
        source: opts.source,
        sessionId: opts.sessionId ?? candidate.sessionId,
        candidate_id: candidate.id,
        candidate_tier: candidate.tier,
        candidate_breakdown: candidate.breakdown,
        severity_score: severityResult.score,
        severity_breakdown: severityResult.breakdown,
        candidate_reasons: candidate.reasons.map((r) => r.detail),
        evidence,
    };
}
async function detectPendingDecisionsAsync(transitions, opts) {
    const candidates = await (0, candidateGenerator_js_1.generateDecisionCandidates)(transitions, opts);
    for (const c of candidates.filter((x) => x.tier === 'observe')) {
        const moduleCount = await (0, impactRadius_js_1.resolveImpactModuleCount)(opts.workspaceRoot, c.affectedFiles, c.domain);
        const sev = await (0, severityEngine_js_1.scoreDecisionSeverityAsync)({
            candidate: c,
            workspaceRoot: opts.workspaceRoot,
            moduleCount,
            largeDeletion: opts.largeDeletion,
            userIntentText: opts.userIntentText,
            aiDriven: opts.aiDriven,
        });
        await persistObservedCandidate(opts.workspaceRoot, c, sev.severity).catch(() => undefined);
    }
    const pending = [];
    for (const c of candidates) {
        if (c.tier === 'ignore') {
            continue;
        }
        const p = await candidateToPending(c, opts);
        if (p) {
            pending.push(p);
        }
    }
    if (opts.enhanceWithAi) {
        for (const p of pending) {
            const event = transitions.find((t) => t.id === p.transition_id);
            const synthetic = event ?? {
                schema: 'state_transition.v1',
                id: p.transition_id,
                type: 'state_transition',
                domain: p.domain,
                before: p.before,
                after: p.after,
                affectedFiles: p.affectedFiles,
                sessionId: p.sessionId,
                timestamp: p.created_at,
                score: p.score,
            };
            const enhanced = await (0, decisionGenerator_js_1.enhancePendingSummaryWithAi)(opts.workspaceRoot, synthetic, p.generatedSummary);
            p.generatedSummary = {
                decision: enhanced.decision,
                possibleWhy: enhanced.possibleWhy,
                alternatives: enhanced.alternatives,
                tradeoffs: enhanced.tradeoffs,
                impact: enhanced.impact,
            };
        }
    }
    return pending.sort((a, b) => {
        const sev = (b.severity === 'CRITICAL' ? 4 : b.severity === 'HIGH' ? 3 : 2) -
            (a.severity === 'CRITICAL' ? 4 : a.severity === 'HIGH' ? 3 : 2);
        if (sev !== 0) {
            return sev;
        }
        return b.score - a.score;
    });
}
function detectPendingDecisions(_transitions, _opts) {
    throw new Error('detectPendingDecisions is sync-only stub removed; use detectPendingDecisionsAsync(workspace transitions, opts)');
}
