"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.buildRetrievalPlan = buildRetrievalPlan;
const ALL = ['decision', 'constraint', 'evolution', 'state', 'activity'];
function buildRetrievalPlan(ctx) {
    const reasons = [];
    const priority = {};
    const sources = new Set();
    const isDbAuth = ctx.domains.includes('database') ||
        ctx.domains.includes('authentication') ||
        ctx.domains.includes('security');
    const isUi = ctx.domains.length === 1 && ctx.domains[0] === 'ui';
    const isDebug = ctx.operation === 'debug';
    const isDesign = ctx.operation === 'design' || ctx.domains.includes('architecture');
    if (isDebug) {
        sources.add('activity');
        sources.add('evolution');
        sources.add('state');
        priority.activity = 1;
        priority.evolution = 1;
        priority.state = 2;
        priority.decision = 3;
        reasons.push('debug → activity + evolution + state');
    }
    else if (isUi && !isDbAuth) {
        sources.add('state');
        sources.add('activity');
        sources.add('decision');
        priority.state = 1;
        priority.activity = 2;
        priority.decision = 2;
        reasons.push('ui modify → state + light activity/decision');
    }
    else if (isDbAuth || isDesign || ctx.risk === 'high') {
        sources.add('decision');
        sources.add('constraint');
        sources.add('evolution');
        sources.add('state');
        priority.decision = 1;
        priority.constraint = 1;
        priority.state = 2;
        priority.evolution = 2;
        priority.activity = 3;
        reasons.push('core domain / high risk → decision + constraint + evolution + state');
    }
    else if (ctx.operation === 'explain' || ctx.operation === 'review') {
        sources.add('decision');
        sources.add('evolution');
        sources.add('state');
        priority.decision = 1;
        priority.evolution = 1;
        priority.state = 2;
        reasons.push('explain/review → decision + evolution');
    }
    else {
        sources.add('state');
        sources.add('decision');
        priority.state = 1;
        priority.decision = 2;
        priority.activity = 3;
        reasons.push('default → state + decision');
    }
    if (ctx.domains.length && !sources.has('state')) {
        sources.add('state');
        priority.state = priority.state ?? 2;
    }
    const ordered = ALL.filter((s) => sources.has(s)).sort((a, b) => (priority[a] ?? 9) - (priority[b] ?? 9));
    return {
        sources: ordered.length ? ordered : ['state', 'decision'],
        priority,
        reason: reasons,
    };
}
