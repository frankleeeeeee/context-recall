/**
 * Budget Manager — soft token budget for context packages (优化.md §10).
 * Default 4000 with absolute base allocation, scaled to budget.
 */
import type { ProjectContext, RetrievedItem, RetrievedItemType } from '../types.js';
export declare const DEFAULT_CONTEXT_BUDGET = 4000;
/** Absolute base allocation at 4000 tokens (优化.md §10). */
export declare const BASE_ALLOCATION_AT_4000: Record<RetrievedItemType, number>;
/** Rough token estimate: ~4 chars / token. */
export declare function estimateTokens(text: string): number;
export declare function defaultAllocation(ctx: ProjectContext, budget: number): Partial<Record<RetrievedItemType, number>>;
export declare function applyBudget(items: RetrievedItem[], ctx: ProjectContext, budget?: number): {
    items: RetrievedItem[];
    used_estimate: number;
    allocation: Partial<Record<RetrievedItemType, number>>;
};
//# sourceMappingURL=budgetManager.d.ts.map