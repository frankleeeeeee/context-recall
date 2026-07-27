import type { DomainStateValue, EvolutionDomain } from '../types.js';
import type { CandidateReason } from './types.js';
/**
 * Historical decision conflict (优化.md 第五层) — Contorium differentiator.
 * +50 when a new transition contradicts an accepted ADR.
 */
export declare function scoreHistoricalConflict(workspaceRoot: string, domain: EvolutionDomain, before: DomainStateValue | string | null, after: DomainStateValue | string | null): Promise<{
    points: number;
    reasons: CandidateReason[];
}>;
//# sourceMappingURL=historicalConflict.d.ts.map