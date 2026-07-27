"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.scoreRetrievedItem = scoreRetrievedItem;
exports.rankContextItems = rankContextItems;
const scoring_js_1 = require("./scoring.js");
const dependencyAffinity_js_1 = require("./dependencyAffinity.js");
function daysSince(iso) {
    if (!iso) {
        return 999;
    }
    const t = Date.parse(iso);
    if (!Number.isFinite(t)) {
        return 999;
    }
    return Math.max(0, (Date.now() - t) / (24 * 60 * 60 * 1000));
}
function constraintImportance(item) {
    if (item.type !== 'constraint') {
        return (item.importance ??
            (item.type === 'decision'
                ? scoring_js_1.SCORE_WEIGHTS.importance_decision_default
                : scoring_js_1.SCORE_WEIGHTS.importance_other_default));
    }
    const severity = item.meta?.severity;
    if (severity === 'critical') {
        return scoring_js_1.SCORE_WEIGHTS.importance_constraint_critical;
    }
    return item.importance ?? scoring_js_1.SCORE_WEIGHTS.importance_constraint_default;
}
function scoreRetrievedItem(item, ctx, graph) {
    let semantic = 0;
    const blob = `${item.title} ${item.body} ${item.domain ?? ''}`.toLowerCase();
    if (item.domain && ctx.domains.includes(item.domain)) {
        semantic += scoring_js_1.SCORE_WEIGHTS.semantic_domain;
    }
    else if (ctx.domains.some((d) => blob.includes(d))) {
        semantic += scoring_js_1.SCORE_WEIGHTS.semantic_domain_soft;
    }
    if (ctx.entities.some((e) => e.length > 2 && blob.includes(e))) {
        semantic += scoring_js_1.SCORE_WEIGHTS.semantic_entity;
    }
    if (ctx.modules.some((m) => blob.includes(m.toLowerCase()))) {
        semantic += scoring_js_1.SCORE_WEIGHTS.semantic_module;
    }
    const dependency = (0, dependencyAffinity_js_1.dependencyAffinityPoints)(item, ctx, graph);
    const importance = constraintImportance(item);
    const recency = (0, scoring_js_1.recencyPoints)(daysSince(item.at));
    const confidencePts = (0, scoring_js_1.confidencePoints)(item.confidence);
    const impact = item.type === 'evolution' || item.type === 'state'
        ? scoring_js_1.SCORE_WEIGHTS.impact_evo_state
        : item.type === 'decision'
            ? scoring_js_1.SCORE_WEIGHTS.impact_decision
            : scoring_js_1.SCORE_WEIGHTS.impact_other;
    const stalePenalty = item.stale ? scoring_js_1.SCORE_WEIGHTS.stale_penalty : 0;
    return Math.max(0, semantic + dependency + importance + recency + confidencePts + impact - stalePenalty);
}
function rankContextItems(items, ctx, graph) {
    const scored = items.map((item) => {
        const score = scoreRetrievedItem(item, ctx, graph);
        const depPts = (0, dependencyAffinity_js_1.dependencyAffinityPoints)(item, ctx, graph);
        const reason = item.why_included ??
            (depPts >= scoring_js_1.SCORE_WEIGHTS.dependency_affinity_per_hit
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
