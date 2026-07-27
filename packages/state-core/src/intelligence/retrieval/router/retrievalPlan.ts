/**
 * Retrieval Mode — transfer-style modes upgraded for Context Intelligence (优化.md §八).
 * context | handoff | intelligence | history | execution
 */
import type { ProjectContext, RetrievalPlan, RetrievalSourceName } from '../types.js';
import type { RetrievalMode } from '../types.js';

const ALL: RetrievalSourceName[] = ['decision', 'constraint', 'evolution', 'state', 'activity'];

/** Default budgets per mode (soft tokens) — 优化.md §八 + §10. */
export const MODE_BUDGET: Record<RetrievalMode, number> = {
  context: 4000,
  execution: 3500,
  handoff: 5000,
  intelligence: 8000,
  history: 3000,
};

/**
 * Mode-first plan overlay. Returns null when mode should fall through to domain router.
 */
export function planForMode(mode: RetrievalMode | undefined, ctx: ProjectContext): RetrievalPlan | null {
  if (!mode || mode === 'context') {
    return null;
  }

  if (mode === 'execution') {
    return {
      sources: ['decision', 'constraint', 'evolution', 'state'],
      priority: { decision: 1, constraint: 1, evolution: 2, state: 2 },
      reason: [`mode:execution → decisions + constraints + evolution for ${ctx.domains.join(',') || 'task'}`],
    };
  }

  if (mode === 'handoff') {
    return {
      sources: ['state', 'decision', 'evolution', 'activity', 'constraint'],
      priority: { state: 1, decision: 1, evolution: 2, activity: 2, constraint: 3 },
      reason: ['mode:handoff → continuity package across sessions'],
    };
  }

  if (mode === 'intelligence') {
    return {
      sources: [...ALL],
      priority: { decision: 1, constraint: 1, state: 1, evolution: 2, activity: 3 },
      reason: ['mode:intelligence → full project intelligence'],
    };
  }

  if (mode === 'history') {
    return {
      sources: ['activity', 'evolution', 'decision', 'state'],
      priority: { activity: 1, evolution: 1, decision: 2, state: 3 },
      reason: ['mode:history → time / evolution query'],
    };
  }

  return null;
}

export function resolveModeBudget(mode: RetrievalMode | undefined, explicit?: number): number {
  if (explicit && explicit > 0) {
    return explicit;
  }
  return MODE_BUDGET[mode ?? 'context'] ?? 4000;
}
