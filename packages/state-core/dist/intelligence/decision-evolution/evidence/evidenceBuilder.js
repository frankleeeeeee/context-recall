"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.DECISION_EVIDENCE_SCHEMA = void 0;
exports.buildDecisionEvidence = buildDecisionEvidence;
exports.formatEvidenceLines = formatEvidenceLines;
exports.reasonsToEvidenceItems = reasonsToEvidenceItems;
exports.evidenceItemsOf = evidenceItemsOf;
const fingerprint_js_1 = require("../fingerprint.js");
exports.DECISION_EVIDENCE_SCHEMA = 'decision_evidence.v1';
function mapReasonCode(code) {
    switch (code) {
        case 'state_transition':
            return 'state_transition';
        case 'architecture_pattern':
            return 'file_pattern';
        case 'impact':
            return 'impact';
        case 'dependency':
            return 'dependency';
        case 'historical_conflict':
            return 'historical_conflict';
        default:
            return 'other';
    }
}
/** Build explainable evidence bundle from a scored candidate. */
function buildDecisionEvidence(candidate) {
    const evidence = [];
    const before = (0, fingerprint_js_1.domainLabel)(candidate.before);
    const after = (0, fingerprint_js_1.domainLabel)(candidate.after);
    if (before !== after) {
        const reason = `${candidate.domain} changed ${before}→${after}`;
        evidence.push({
            type: 'state_transition',
            reason,
            detail: reason,
            before,
            after,
            points: candidate.breakdown.state_transition,
        });
    }
    for (const r of candidate.reasons) {
        const type = mapReasonCode(r.code);
        if (type === 'state_transition' && evidence.some((e) => e.type === 'state_transition')) {
            continue;
        }
        const item = {
            type,
            reason: r.detail,
            detail: r.detail,
            points: r.points,
        };
        if (type === 'file_pattern') {
            item.files = candidate.affectedFiles.slice(0, 8);
        }
        if (type === 'impact') {
            item.modules = candidate.affectedFiles.length;
        }
        evidence.push(item);
    }
    return {
        schema: exports.DECISION_EVIDENCE_SCHEMA,
        candidate_id: candidate.id,
        domain: candidate.domain,
        summary: `Candidate ${candidate.domain}: ${candidate.transition_label} (score ${candidate.candidate_score})`,
        evidence,
        created_at: candidate.created_at,
    };
}
/** Human-readable lines for Ask / IDE "why do you think this is a decision?" */
function formatEvidenceLines(ev) {
    const items = Array.isArray(ev) ? ev : ev.evidence;
    return items.map((e) => {
        const reason = e.reason || e.detail || '';
        if (e.type === 'state_transition' && e.before && e.after) {
            return `· ${e.type}: ${e.before} → ${e.after}`;
        }
        if (e.files?.length) {
            return `· ${e.type}: ${reason} [${e.files.slice(0, 3).join(', ')}]`;
        }
        return `· ${e.type}: ${reason}`;
    });
}
function reasonsToEvidenceItems(reasons) {
    return reasons.map((r) => ({
        type: mapReasonCode(r.code),
        reason: r.detail,
        detail: r.detail,
        points: r.points,
    }));
}
/** Flatten evidence for candidate.evidence[] / Ask "为什么提醒我？" */
function evidenceItemsOf(candidate) {
    const ev = candidate.evidence;
    if (!ev) {
        return [];
    }
    if (Array.isArray(ev)) {
        return ev;
    }
    return ev.evidence ?? [];
}
