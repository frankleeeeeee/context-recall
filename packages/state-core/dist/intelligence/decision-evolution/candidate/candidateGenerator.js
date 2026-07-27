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
exports.generateDecisionCandidates = generateDecisionCandidates;
exports.shouldPromoteCandidate = shouldPromoteCandidate;
/**
 * Decision Candidate Generator — Rule First (优化.md V1).
 * Answers: "这次变化有没有可能代表一个项目决策？"
 *
 * CandidateScore =
 *   StateTransition + ArchitecturePattern + Dependency + Impact + HistoricalConflict
 */
const fingerprint_js_1 = require("../fingerprint.js");
const architecturePattern_js_1 = require("./architecturePattern.js");
const impactRadius_js_1 = require("./impactRadius.js");
const historicalConflict_js_1 = require("./historicalConflict.js");
const candidateScore_js_1 = require("./candidateScore.js");
const types_js_1 = require("./types.js");
const evidenceBuilder_js_1 = require("../evidence/evidenceBuilder.js");
const impactGraph_js_1 = require("../../dimensions/impactGraph.js");
const stateAnalyzer_js_1 = require("../stateAnalyzer.js");
const fs = __importStar(require("node:fs/promises"));
const path = __importStar(require("node:path"));
function makeId(domain) {
    return `cand_${domain}_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 5)}`;
}
function resolveDomain(transition, patternDomain) {
    if (transition?.domain && transition.domain !== 'other') {
        return transition.domain;
    }
    return patternDomain ?? transition?.domain ?? 'other';
}
async function readPackageDeps(workspaceRoot) {
    try {
        const text = await fs.readFile(path.join(workspaceRoot, 'package.json'), 'utf8');
        const pkg = JSON.parse(text);
        return { ...(pkg.dependencies ?? {}), ...(pkg.devDependencies ?? {}) };
    }
    catch {
        return {};
    }
}
async function generateDecisionCandidates(transitions, ctx) {
    const files = ctx.affectedFiles.length > 0
        ? ctx.affectedFiles
        : [...new Set(transitions.flatMap((t) => t.affectedFiles))];
    const pattern = (0, architecturePattern_js_1.detectArchitecturePatterns)(files);
    const projectState = await (0, stateAnalyzer_js_1.readProjectState)(ctx.workspaceRoot).catch(() => null);
    const signals = [
        ...(projectState?.signals ?? []),
        ...(ctx.dependencySignals ?? []),
    ];
    const currentDeps = ctx.addedCoreDeps?.length
        ? await readPackageDeps(ctx.workspaceRoot)
        : projectState?.package_deps?.length
            ? Object.fromEntries(projectState.package_deps.map((d) => [d, '*']))
            : await readPackageDeps(ctx.workspaceRoot);
    const addedCore = ctx.addedCoreDeps?.length
        ? ctx.addedCoreDeps
        : (0, architecturePattern_js_1.detectAddedCoreDeps)(ctx.previousDeps, currentDeps);
    const dep = (0, architecturePattern_js_1.scoreDependencySignals)(files, signals, addedCore);
    const impactGraph = await (0, impactGraph_js_1.readImpactGraph)(ctx.workspaceRoot).catch(() => null);
    const worklist = transitions.length > 0 ? transitions : pattern.points > 0 || dep.points > 0 ? [undefined] : [];
    const out = [];
    for (const t of worklist) {
        const domain = resolveDomain(t, pattern.primaryDomain);
        const before = t?.before ?? null;
        const after = t?.after ?? null;
        const beforeLabel = (0, fingerprint_js_1.domainLabel)(before);
        const afterLabel = (0, fingerprint_js_1.domainLabel)(after);
        const reasons = [];
        let statePts = 0;
        if (t && beforeLabel !== afterLabel) {
            statePts = candidateScore_js_1.STATE_TRANSITION_POINTS;
            reasons.push({
                code: 'state_transition',
                detail: `${domain}: ${beforeLabel} → ${afterLabel}`,
                points: statePts,
            });
        }
        const patternPts = pattern.points;
        const depPts = dep.points;
        const moduleHint = (0, impactRadius_js_1.resolveImpactModuleHint)(impactGraph, files, domain);
        const impact = (0, impactRadius_js_1.scoreImpactRadius)(files, moduleHint);
        const impactPts = impact.points;
        reasons.push(...pattern.reasons, ...dep.reasons, ...impact.reasons);
        const hist = await (0, historicalConflict_js_1.scoreHistoricalConflict)(ctx.workspaceRoot, domain, before, after);
        reasons.push(...hist.reasons);
        const raw = {
            state_transition: statePts,
            architecture_pattern: patternPts,
            dependency: depPts,
            impact: impactPts,
            historical_conflict: hist.points,
        };
        const { total, normalized } = (0, candidateScore_js_1.normalizeCandidateScore)(raw);
        const breakdown = {
            state_transition: Math.round(normalized.state_transition),
            architecture_pattern: Math.round(normalized.architecture_pattern),
            dependency: Math.round(normalized.dependency),
            impact: Math.round(normalized.impact),
            historical_conflict: Math.round(normalized.historical_conflict),
            raw_total: statePts + patternPts + depPts + impactPts + hist.points,
            total,
        };
        if (!t && breakdown.total < 40) {
            continue;
        }
        const tier = (0, candidateScore_js_1.tierFromCandidateScore)(breakdown.total);
        const confidence = Math.min(0.99, 0.35 + breakdown.total / 120);
        const candidate = {
            schema: types_js_1.DECISION_CANDIDATE_SCHEMA,
            id: makeId(domain),
            domain,
            transition_label: `${beforeLabel} → ${afterLabel}`,
            before,
            after,
            affectedFiles: (t?.affectedFiles?.length ? t.affectedFiles : files).slice(0, 32),
            transition_id: t?.id,
            sessionId: ctx.sessionId ?? t?.sessionId,
            candidate_score: breakdown.total,
            tier,
            breakdown,
            reasons,
            confidence,
            created_at: new Date().toISOString(),
        };
        candidate.evidence = (0, evidenceBuilder_js_1.buildDecisionEvidence)(candidate).evidence;
        out.push(candidate);
    }
    const best = new Map();
    for (const c of out) {
        const key = `${c.domain}|${c.transition_label}`;
        const prev = best.get(key);
        if (!prev || c.candidate_score > prev.candidate_score) {
            best.set(key, c);
        }
    }
    return [...best.values()].sort((a, b) => b.candidate_score - a.candidate_score);
}
function shouldPromoteCandidate(tier) {
    return tier === 'candidate' || tier === 'observe';
}
