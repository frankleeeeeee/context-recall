/**
 * Ranking score components (优化.md §六 / 调整 3) — extracted for clarity.
 * ContextScore = SemanticMatch + DependencyAffinity + DecisionImportance + Recency + Confidence + Impact − StalePenalty
 */
export const SCORE_WEIGHTS = {
  semantic_domain: 25,
  semantic_domain_soft: 15,
  semantic_entity: 10,
  semantic_module: 8,
  dependency_affinity_cap: 25,
  dependency_affinity_per_hit: 8,
  dependency_graph_boost: 10,
  importance_decision_default: 15,
  importance_constraint_default: 20,
  importance_constraint_critical: 35,
  importance_other_default: 8,
  recency_hot: 12,
  recency_warm: 8,
  recency_cold: 4,
  confidence_scale: 12,
  impact_decision: 10,
  impact_evo_state: 8,
  impact_other: 5,
  stale_penalty: 40,
} as const;

export function recencyPoints(ageDays: number): number {
  if (ageDays <= 30) {
    return SCORE_WEIGHTS.recency_hot;
  }
  if (ageDays <= 90) {
    return SCORE_WEIGHTS.recency_warm;
  }
  return SCORE_WEIGHTS.recency_cold;
}

export function confidencePoints(confidence: number | undefined): number {
  return Math.round((confidence ?? 0.5) * SCORE_WEIGHTS.confidence_scale);
}
