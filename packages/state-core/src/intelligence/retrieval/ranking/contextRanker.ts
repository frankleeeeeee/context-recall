/**
 * Context Ranking — ContextScore formula (V1 §8 / 优化.md 调整 3–4). Rule-first, no LLM.
 */
import type { ImpactGraphArtifact } from '../../types.js';
import type { ProjectContext, RankedRetrieval, RetrievedItem } from '../types.js';
import {
  SCORE_WEIGHTS,
  confidencePoints,
  recencyPoints,
} from './scoring.js';
import { dependencyAffinityPoints } from './dependencyAffinity.js';

function daysSince(iso?: string): number {
  if (!iso) {
    return 999;
  }
  const t = Date.parse(iso);
  if (!Number.isFinite(t)) {
    return 999;
  }
  return Math.max(0, (Date.now() - t) / (24 * 60 * 60 * 1000));
}

function constraintImportance(item: RetrievedItem): number {
  if (item.type !== 'constraint') {
    return (
      item.importance ??
      (item.type === 'decision'
        ? SCORE_WEIGHTS.importance_decision_default
        : SCORE_WEIGHTS.importance_other_default)
    );
  }
  const severity = item.meta?.severity;
  if (severity === 'critical') {
    return SCORE_WEIGHTS.importance_constraint_critical;
  }
  return item.importance ?? SCORE_WEIGHTS.importance_constraint_default;
}

export function scoreRetrievedItem(
  item: RetrievedItem,
  ctx: ProjectContext,
  graph?: ImpactGraphArtifact | null,
): number {
  let semantic = 0;
  const blob = `${item.title} ${item.body} ${item.domain ?? ''}`.toLowerCase();
  if (item.domain && ctx.domains.includes(item.domain)) {
    semantic += SCORE_WEIGHTS.semantic_domain;
  } else if (ctx.domains.some((d) => blob.includes(d))) {
    semantic += SCORE_WEIGHTS.semantic_domain_soft;
  }
  if (ctx.entities.some((e) => e.length > 2 && blob.includes(e))) {
    semantic += SCORE_WEIGHTS.semantic_entity;
  }
  if (ctx.modules.some((m) => blob.includes(m.toLowerCase()))) {
    semantic += SCORE_WEIGHTS.semantic_module;
  }

  const dependency = dependencyAffinityPoints(item, ctx, graph);
  const importance = constraintImportance(item);
  const recency = recencyPoints(daysSince(item.at));
  const confidencePts = confidencePoints(item.confidence);

  const impact =
    item.type === 'evolution' || item.type === 'state'
      ? SCORE_WEIGHTS.impact_evo_state
      : item.type === 'decision'
        ? SCORE_WEIGHTS.impact_decision
        : SCORE_WEIGHTS.impact_other;

  const stalePenalty = item.stale ? SCORE_WEIGHTS.stale_penalty : 0;

  return Math.max(0, semantic + dependency + importance + recency + confidencePts + impact - stalePenalty);
}

export function rankContextItems(
  items: RetrievedItem[],
  ctx: ProjectContext,
  graph?: ImpactGraphArtifact | null,
): RankedRetrieval {
  const scored = items.map((item) => {
    const score = scoreRetrievedItem(item, ctx, graph);
    const depPts = dependencyAffinityPoints(item, ctx, graph);
    const reason =
      item.why_included ??
      (depPts >= SCORE_WEIGHTS.dependency_affinity_per_hit
        ? 'dependency/module affinity'
        : item.stale
          ? 'included with stale penalty'
          : item.domain && ctx.domains.includes(item.domain)
            ? `matches domain ${item.domain}`
            : `type ${item.type}`);
    return {
      ...item,
      score,
      why_included: reason,
    };
  });

  scored.sort((a, b) => {
    const aCrit = a.type === 'constraint' && a.meta?.severity === 'critical';
    const bCrit = b.type === 'constraint' && b.meta?.severity === 'critical';
    if (aCrit !== bCrit) {
      return aCrit ? -1 : 1;
    }
    return (b.score ?? 0) - (a.score ?? 0);
  });

  return {
    items: scored,
    explain: scored.map((i) => ({
      id: i.id,
      reason: i.why_included ?? '',
      score: i.score ?? 0,
    })),
  };
}
