"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.STATE_TRANSITION_POINTS = exports.CANDIDATE_OBSERVE_BELOW = exports.CANDIDATE_IGNORE_BELOW = exports.CANDIDATE_RAW_CAPS = exports.CANDIDATE_WEIGHTS = void 0;
exports.normalizeComponent = normalizeComponent;
exports.normalizeCandidateScore = normalizeCandidateScore;
exports.tierFromCandidateScore = tierFromCandidateScore;
/**
 * Normalized Candidate Score 0–100 (微调 §3) — avoids unbounded additive explosion.
 *
 * CandidateScore =
 *   StateTransition * 0.4
 * + Pattern         * 0.2
 * + Impact          * 0.2
 * + Dependency      * 0.1
 * + Conflict        * 0.1
 *
 * Each component is first normalized to 0–100 against its raw cap.
 */
exports.CANDIDATE_WEIGHTS = {
    state_transition: 0.4,
    architecture_pattern: 0.2,
    impact: 0.2,
    dependency: 0.1,
    historical_conflict: 0.1,
};
/** Raw caps used to normalize each layer to 0–100 before weighting. */
exports.CANDIDATE_RAW_CAPS = {
    state_transition: 80,
    architecture_pattern: 100, // stacked domain patterns
    impact: 30,
    dependency: 20,
    historical_conflict: 50,
};
/** Tier thresholds on normalized 0–100 score. */
exports.CANDIDATE_IGNORE_BELOW = 40;
exports.CANDIDATE_OBSERVE_BELOW = 80;
function normalizeComponent(raw, cap) {
    if (cap <= 0) {
        return 0;
    }
    return Math.max(0, Math.min(100, (raw / cap) * 100));
}
function normalizeCandidateScore(raw) {
    const normalized = {
        state_transition: normalizeComponent(raw.state_transition, exports.CANDIDATE_RAW_CAPS.state_transition),
        architecture_pattern: normalizeComponent(raw.architecture_pattern, exports.CANDIDATE_RAW_CAPS.architecture_pattern),
        impact: normalizeComponent(raw.impact, exports.CANDIDATE_RAW_CAPS.impact),
        dependency: normalizeComponent(raw.dependency, exports.CANDIDATE_RAW_CAPS.dependency),
        historical_conflict: normalizeComponent(raw.historical_conflict, exports.CANDIDATE_RAW_CAPS.historical_conflict),
    };
    const total = Math.round(normalized.state_transition * exports.CANDIDATE_WEIGHTS.state_transition +
        normalized.architecture_pattern * exports.CANDIDATE_WEIGHTS.architecture_pattern +
        normalized.impact * exports.CANDIDATE_WEIGHTS.impact +
        normalized.dependency * exports.CANDIDATE_WEIGHTS.dependency +
        normalized.historical_conflict * exports.CANDIDATE_WEIGHTS.historical_conflict);
    return { total: Math.max(0, Math.min(100, total)), normalized };
}
function tierFromCandidateScore(total) {
    if (total < exports.CANDIDATE_IGNORE_BELOW) {
        return 'ignore';
    }
    if (total < exports.CANDIDATE_OBSERVE_BELOW) {
        return 'observe';
    }
    return 'candidate';
}
/** @deprecated raw layer point — kept for evidence display */
exports.STATE_TRANSITION_POINTS = 80;
