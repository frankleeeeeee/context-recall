/**
 * Retrieval Mode — transfer-style modes upgraded for Context Intelligence (优化.md §八).
 * context | handoff | intelligence | history | execution
 */
import type { ProjectContext, RetrievalPlan } from '../types.js';
import type { RetrievalMode } from '../types.js';
/** Default budgets per mode (soft tokens) — 优化.md §八 + §10. */
export declare const MODE_BUDGET: Record<RetrievalMode, number>;
/**
 * Mode-first plan overlay. Returns null when mode should fall through to domain router.
 */
export declare function planForMode(mode: RetrievalMode | undefined, ctx: ProjectContext): RetrievalPlan | null;
export declare function resolveModeBudget(mode: RetrievalMode | undefined, explicit?: number): number;
//# sourceMappingURL=retrievalPlan.d.ts.map