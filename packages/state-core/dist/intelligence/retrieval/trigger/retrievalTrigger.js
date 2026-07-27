"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.evaluateRetrievalTrigger = evaluateRetrievalTrigger;
const riskDetector_js_1 = require("./riskDetector.js");
const FORCE_MODES = new Set(['execution', 'handoff', 'intelligence', 'history']);
function evaluateRetrievalTrigger(ctx, request) {
    const reasons = [];
    const mode = request.mode ?? 'context';
    const files = [
        ...(request.taskContext?.files ?? []),
        ...(request.taskContext?.changedFiles ?? []),
    ];
    if (request.bypassCache) {
        return { need_retrieval: true, reasons: ['bypass_cache'] };
    }
    if (FORCE_MODES.has(mode)) {
        reasons.push(`mode:${mode}`);
        return { need_retrieval: true, reasons };
    }
    const highRiskDomains = (0, riskDetector_js_1.detectHighRiskDomains)(ctx.domains);
    if (highRiskDomains.length) {
        reasons.push(...highRiskDomains.map((d) => `high-risk domain: ${d}`));
    }
    if ((0, riskDetector_js_1.isHighRiskContext)(ctx)) {
        reasons.push('elevated project risk');
    }
    if ((0, riskDetector_js_1.isActionIntent)(ctx.operation)) {
        reasons.push(`intent:${ctx.operation}`);
    }
    if (files.length > 0 && ctx.operation === 'modify') {
        reasons.push('active file modification context');
    }
    if (reasons.length > 0) {
        return { need_retrieval: true, reasons };
    }
    if ((0, riskDetector_js_1.isLowSignalIntent)(ctx.operation) && !files.length && ctx.domains.length <= 1) {
        return {
            need_retrieval: false,
            reasons: ['low-signal explain/read-only task without active files'],
        };
    }
    if (ctx.domains.length === 0 && !files.length) {
        return { need_retrieval: false, reasons: ['no task context signals'] };
    }
    return { need_retrieval: true, reasons: ['default project context retrieval'] };
}
