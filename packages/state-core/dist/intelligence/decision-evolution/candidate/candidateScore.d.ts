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
export declare const CANDIDATE_WEIGHTS: {
    readonly state_transition: 0.4;
    readonly architecture_pattern: 0.2;
    readonly impact: 0.2;
    readonly dependency: 0.1;
    readonly historical_conflict: 0.1;
};
/** Raw caps used to normalize each layer to 0–100 before weighting. */
export declare const CANDIDATE_RAW_CAPS: {
    readonly state_transition: 80;
    readonly architecture_pattern: 100;
    readonly impact: 30;
    readonly dependency: 20;
    readonly historical_conflict: 50;
};
/** Tier thresholds on normalized 0–100 score. */
export declare const CANDIDATE_IGNORE_BELOW = 40;
export declare const CANDIDATE_OBSERVE_BELOW = 80;
export type CandidateTier = 'ignore' | 'observe' | 'candidate';
export declare function normalizeComponent(raw: number, cap: number): number;
export declare function normalizeCandidateScore(raw: {
    state_transition: number;
    architecture_pattern: number;
    dependency: number;
    impact: number;
    historical_conflict: number;
}): {
    total: number;
    normalized: typeof raw;
};
export declare function tierFromCandidateScore(total: number): CandidateTier;
/** @deprecated raw layer point — kept for evidence display */
export declare const STATE_TRANSITION_POINTS = 80;
//# sourceMappingURL=candidateScore.d.ts.map