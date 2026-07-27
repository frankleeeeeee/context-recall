/**
 * Ranking score components (优化.md §六 / 调整 3) — extracted for clarity.
 * ContextScore = SemanticMatch + DependencyAffinity + DecisionImportance + Recency + Confidence + Impact − StalePenalty
 */
export declare const SCORE_WEIGHTS: {
    readonly semantic_domain: 25;
    readonly semantic_domain_soft: 15;
    readonly semantic_entity: 10;
    readonly semantic_module: 8;
    readonly dependency_affinity_cap: 25;
    readonly dependency_affinity_per_hit: 8;
    readonly dependency_graph_boost: 10;
    readonly importance_decision_default: 15;
    readonly importance_constraint_default: 20;
    readonly importance_constraint_critical: 35;
    readonly importance_other_default: 8;
    readonly recency_hot: 12;
    readonly recency_warm: 8;
    readonly recency_cold: 4;
    readonly confidence_scale: 12;
    readonly impact_decision: 10;
    readonly impact_evo_state: 8;
    readonly impact_other: 5;
    readonly stale_penalty: 40;
};
export declare function recencyPoints(ageDays: number): number;
export declare function confidencePoints(confidence: number | undefined): number;
//# sourceMappingURL=scoring.d.ts.map