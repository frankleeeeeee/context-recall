import type { EvolutionDomain } from './types.js';
/**
 * Domain decision-score table (优化.md Step 5 / decision-score).
 * Used for confidence + legacy score>=60 gate; Severity is primary UX gate.
 */
export declare const DOMAIN_SCORE: Record<EvolutionDomain, number>;
/** Legacy threshold — score >= 60 enters Pending when severity not used. */
export declare const PENDING_SCORE_THRESHOLD = 60;
export declare function scoreTransition(domain: EvolutionDomain, extra?: number): number;
export declare function shouldCreatePendingByScore(score: number): boolean;
//# sourceMappingURL=decisionScore.d.ts.map