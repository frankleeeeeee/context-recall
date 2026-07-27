"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.reviewDecision = exports.listPendingDecisions = exports.getDecisionEvolution = void 0;
exports.detectTransition = detectTransition;
exports.createDecisionReview = createDecisionReview;
exports.getPendingDecisions = getPendingDecisions;
exports.acceptDecision = acceptDecision;
exports.ignoreDecision = ignoreDecision;
/**
 * L4 PIL API surface (V2 §十四) — thin aliases over Decision Evolution pipeline.
 */
const pipeline_js_1 = require("./pipeline.js");
const ReviewManager_js_1 = require("./review/ReviewManager.js");
const commitManager_js_1 = require("./commitManager.js");
Object.defineProperty(exports, "listPendingDecisions", { enumerable: true, get: function () { return commitManager_js_1.listPendingDecisions; } });
const pipeline_js_2 = require("./pipeline.js");
Object.defineProperty(exports, "getDecisionEvolution", { enumerable: true, get: function () { return pipeline_js_2.getDecisionEvolution; } });
Object.defineProperty(exports, "reviewDecision", { enumerable: true, get: function () { return pipeline_js_2.reviewDecision; } });
/** detectTransition() — Detect stage */
async function detectTransition(workspaceRoot, opts) {
    return (0, pipeline_js_1.runDecisionEvolutionDetect)(workspaceRoot, opts);
}
/**
 * createDecisionReview() — ensure pending reviews exist after detect,
 * or promote/list queue for human review.
 */
async function createDecisionReview(workspaceRoot, opts) {
    if (opts?.run_detect) {
        await (0, pipeline_js_1.runDecisionEvolutionDetect)(workspaceRoot, { source: 'manual' });
    }
    const mgr = (0, ReviewManager_js_1.createReviewManager)(workspaceRoot);
    if (opts?.pending_id) {
        const promoted = await mgr.promoteToPending(opts.pending_id);
        return {
            workspaceRoot,
            pending: promoted,
            queue: await mgr.listPending('pending'),
        };
    }
    return (0, pipeline_js_2.reviewDecision)(workspaceRoot);
}
/** getPendingDecisions() */
async function getPendingDecisions(workspaceRoot, status = 'pending') {
    const mgr = (0, ReviewManager_js_1.createReviewManager)(workspaceRoot);
    const pending = await mgr.listPending(status);
    return { workspaceRoot, count: pending.length, pending };
}
/** acceptDecision() — human confirmed only */
async function acceptDecision(workspaceRoot, input) {
    return (0, commitManager_js_1.commitPendingDecision)(workspaceRoot, input);
}
/** ignoreDecision() */
async function ignoreDecision(workspaceRoot, pendingId) {
    return (0, commitManager_js_1.ignorePendingDecision)(workspaceRoot, pendingId);
}
