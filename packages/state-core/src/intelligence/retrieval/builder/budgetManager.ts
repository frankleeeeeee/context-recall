/**
 * Budget Manager — soft token budget for context packages (优化.md §10).
 * Default 4000 with absolute base allocation, scaled to budget.
 */
import type { ProjectContext, RetrievedItem, RetrievedItemType } from '../types.js';

export const DEFAULT_CONTEXT_BUDGET = 4000;

/** Absolute base allocation at 4000 tokens (优化.md §10). */
export const BASE_ALLOCATION_AT_4000: Record<RetrievedItemType, number> = {
  state: 1000,
  decision: 1500,
  constraint: 700,
  evolution: 500,
  activity: 300,
};

/** Rough token estimate: ~4 chars / token. */
export function estimateTokens(text: string): number {
  return Math.ceil((text?.length ?? 0) / 4);
}

export function defaultAllocation(
  ctx: ProjectContext,
  budget: number,
): Partial<Record<RetrievedItemType, number>> {
  const scale = budget / DEFAULT_CONTEXT_BUDGET;
  const base: Record<RetrievedItemType, number> = {
    state: Math.floor(BASE_ALLOCATION_AT_4000.state * scale),
    decision: Math.floor(BASE_ALLOCATION_AT_4000.decision * scale),
    constraint: Math.floor(BASE_ALLOCATION_AT_4000.constraint * scale),
    evolution: Math.floor(BASE_ALLOCATION_AT_4000.evolution * scale),
    activity: Math.floor(BASE_ALLOCATION_AT_4000.activity * scale),
  };

  const dbHeavy =
    ctx.domains.includes('database') ||
    ctx.domains.includes('authentication') ||
    ctx.domains.includes('security') ||
    ctx.risk === 'high';

  // Dynamic: database tasks boost Decision weight (优化.md §10 动态)
  if (dbHeavy) {
    const boost = Math.floor(base.activity * 0.5);
    base.decision += boost + Math.floor(base.activity * 0.25);
    base.constraint += Math.floor(base.activity * 0.25);
    base.activity = Math.max(50, Math.floor(base.activity * 0.25));
  }

  if (ctx.operation === 'debug') {
    const fromDecision = Math.floor(base.decision * 0.35);
    base.decision -= fromDecision;
    base.activity += Math.floor(fromDecision * 0.55);
    base.evolution += Math.floor(fromDecision * 0.45);
  }

  return base;
}

export function applyBudget(
  items: RetrievedItem[],
  ctx: ProjectContext,
  budget = DEFAULT_CONTEXT_BUDGET,
): {
  items: RetrievedItem[];
  used_estimate: number;
  allocation: Partial<Record<RetrievedItemType, number>>;
} {
  const allocation = defaultAllocation(ctx, budget);
  const usedByType: Partial<Record<RetrievedItemType, number>> = {};
  const kept: RetrievedItem[] = [];
  let used = 0;

  for (const item of items) {
    const chunk = estimateTokens(`${item.title}\n${item.body}`);
    const cap = allocation[item.type] ?? Math.floor(budget * 0.1);
    const typeUsed = usedByType[item.type] ?? 0;
    if (used + chunk > budget) {
      continue;
    }
    if (typeUsed + chunk > cap && kept.some((k) => k.type === item.type)) {
      continue;
    }
    kept.push(item);
    usedByType[item.type] = typeUsed + chunk;
    used += chunk;
  }

  return { items: kept, used_estimate: used, allocation };
}
