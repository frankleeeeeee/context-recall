"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.BASE_ALLOCATION_AT_4000 = exports.DEFAULT_CONTEXT_BUDGET = void 0;
exports.estimateTokens = estimateTokens;
exports.defaultAllocation = defaultAllocation;
exports.applyBudget = applyBudget;
exports.DEFAULT_CONTEXT_BUDGET = 4000;
/** Absolute base allocation at 4000 tokens (优化.md §10). */
exports.BASE_ALLOCATION_AT_4000 = {
    state: 1000,
    decision: 1500,
    constraint: 700,
    evolution: 500,
    activity: 300,
};
/** Rough token estimate: ~4 chars / token. */
function estimateTokens(text) {
    return Math.ceil((text?.length ?? 0) / 4);
}
function defaultAllocation(ctx, budget) {
    const scale = budget / exports.DEFAULT_CONTEXT_BUDGET;
    const base = {
        state: Math.floor(exports.BASE_ALLOCATION_AT_4000.state * scale),
        decision: Math.floor(exports.BASE_ALLOCATION_AT_4000.decision * scale),
        constraint: Math.floor(exports.BASE_ALLOCATION_AT_4000.constraint * scale),
        evolution: Math.floor(exports.BASE_ALLOCATION_AT_4000.evolution * scale),
        activity: Math.floor(exports.BASE_ALLOCATION_AT_4000.activity * scale),
    };
    const dbHeavy = ctx.domains.includes('database') ||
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
function applyBudget(items, ctx, budget = exports.DEFAULT_CONTEXT_BUDGET) {
    const allocation = defaultAllocation(ctx, budget);
    const usedByType = {};
    const kept = [];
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
