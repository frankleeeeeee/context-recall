"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.resolveDecisionSeverity = resolveDecisionSeverity;
exports.shouldSurfacePending = shouldSurfacePending;
exports.severityRank = severityRank;
exports.actionVerbForAccept = actionVerbForAccept;
const fingerprint_js_1 = require("./fingerprint.js");
const severityEngine_js_1 = require("./severity/severityEngine.js");
const types_js_1 = require("./candidate/types.js");
/** @deprecated Prefer scoreDecisionSeverity via Candidate → Severity Engine. */
function resolveDecisionSeverity(event, opts = {}) {
    const before = (0, fingerprint_js_1.domainLabel)(event.before);
    const after = (0, fingerprint_js_1.domainLabel)(event.after);
    const stub = {
        schema: types_js_1.DECISION_CANDIDATE_SCHEMA,
        id: `tmp_${event.id}`,
        domain: event.domain,
        transition_label: `${before} → ${after}`,
        before: event.before,
        after: event.after,
        affectedFiles: event.affectedFiles,
        transition_id: event.id,
        sessionId: event.sessionId,
        candidate_score: event.score,
        tier: 'candidate',
        breakdown: {
            state_transition: event.score >= 80 ? 80 : 0,
            architecture_pattern: 0,
            dependency: 0,
            impact: 0,
            historical_conflict: 0,
            raw_total: event.score,
            total: event.score,
        },
        reasons: [],
        confidence: 0.5,
        created_at: event.timestamp,
    };
    return (0, severityEngine_js_1.scoreDecisionSeverity)({
        candidate: stub,
        largeDeletion: opts.largeDeletion,
        userIntentText: opts.userIntentText,
        aiDriven: opts.aiDriven,
        moduleCount: opts.moduleCount,
    }).severity;
}
function shouldSurfacePending(severity) {
    return severity !== 'LOW';
}
function severityRank(severity) {
    switch (severity) {
        case 'CRITICAL':
            return 4;
        case 'HIGH':
            return 3;
        case 'NORMAL':
            return 2;
        case 'LOW':
        default:
            return 1;
    }
}
function actionVerbForAccept() {
    return 'Accept Decision';
}
