"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.PENDING_SCORE_THRESHOLD = exports.DOMAIN_SCORE = void 0;
exports.scoreTransition = scoreTransition;
exports.shouldCreatePendingByScore = shouldCreatePendingByScore;
/**
 * Domain decision-score table (优化.md Step 5 / decision-score).
 * Used for confidence + legacy score>=60 gate; Severity is primary UX gate.
 */
exports.DOMAIN_SCORE = {
    database: 40,
    authentication: 40,
    security: 45,
    architecture: 40,
    api_contract: 35,
    cache: 30,
    deployment: 30,
    dependency: 20,
    config: 15,
    ui: 0,
    other: 10,
};
/** Legacy threshold — score >= 60 enters Pending when severity not used. */
exports.PENDING_SCORE_THRESHOLD = 60;
function scoreTransition(domain, extra = 0) {
    return (exports.DOMAIN_SCORE[domain] ?? exports.DOMAIN_SCORE.other) + extra;
}
function shouldCreatePendingByScore(score) {
    return score >= exports.PENDING_SCORE_THRESHOLD;
}
