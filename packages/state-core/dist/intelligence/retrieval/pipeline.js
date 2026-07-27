"use strict";
var __createBinding = (this && this.__createBinding) || (Object.create ? (function(o, m, k, k2) {
    if (k2 === undefined) k2 = k;
    var desc = Object.getOwnPropertyDescriptor(m, k);
    if (!desc || ("get" in desc ? !m.__esModule : desc.writable || desc.configurable)) {
      desc = { enumerable: true, get: function() { return m[k]; } };
    }
    Object.defineProperty(o, k2, desc);
}) : (function(o, m, k, k2) {
    if (k2 === undefined) k2 = k;
    o[k2] = m[k];
}));
var __setModuleDefault = (this && this.__setModuleDefault) || (Object.create ? (function(o, v) {
    Object.defineProperty(o, "default", { enumerable: true, value: v });
}) : function(o, v) {
    o["default"] = v;
});
var __importStar = (this && this.__importStar) || (function () {
    var ownKeys = function(o) {
        ownKeys = Object.getOwnPropertyNames || function (o) {
            var ar = [];
            for (var k in o) if (Object.prototype.hasOwnProperty.call(o, k)) ar[ar.length] = k;
            return ar;
        };
        return ownKeys(o);
    };
    return function (mod) {
        if (mod && mod.__esModule) return mod;
        var result = {};
        if (mod != null) for (var k = ownKeys(mod), i = 0; i < k.length; i++) if (k[i] !== "default") __createBinding(result, mod, k[i]);
        __setModuleDefault(result, mod);
        return result;
    };
})();
Object.defineProperty(exports, "__esModule", { value: true });
exports.retrieveConstraintsApi = void 0;
exports.retrieveContext = retrieveContext;
exports.retrieveDecisionContext = retrieveDecisionContext;
exports.retrieveConstraintsContext = retrieveConstraintsContext;
exports.buildContextPackageFromRequest = buildContextPackageFromRequest;
exports.rankContext = rankContext;
exports.explainRetrieval = explainRetrieval;
/**
 * Retrieval Pipeline — Context Intelligence delivery (V1 / 优化.md).
 * Decision Evolution produces intelligence; Retrieval delivers it before AI work.
 */
const contextAnalyzer_js_1 = require("./context/contextAnalyzer.js");
const retrievalRouter_js_1 = require("./router/retrievalRouter.js");
const retrievalPlan_js_1 = require("./router/retrievalPlan.js");
const decisionRetriever_js_1 = require("./retrievers/decisionRetriever.js");
const evolutionRetriever_js_1 = require("./retrievers/evolutionRetriever.js");
const constraintRetriever_js_1 = require("./retrievers/constraintRetriever.js");
const stateRetriever_js_1 = require("./retrievers/stateRetriever.js");
const activityRetriever_js_1 = require("./retrievers/activityRetriever.js");
const contextRanker_js_1 = require("./ranking/contextRanker.js");
const contextBuilder_js_1 = require("./builder/contextBuilder.js");
const budgetManager_js_1 = require("./builder/budgetManager.js");
const io_js_1 = require("../dimensions/io.js");
const paths_js_1 = require("./paths.js");
const contextCache_js_1 = require("./cache/contextCache.js");
const contextFingerprint_js_1 = require("./cache/contextFingerprint.js");
const retrievalTrigger_js_1 = require("./trigger/retrievalTrigger.js");
const impactGraph_js_1 = require("../dimensions/impactGraph.js");
const path = __importStar(require("node:path"));
function makeRequestId() {
    return `ret_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 5)}`;
}
async function gatherByPlan(workspaceRoot, ctx, sources) {
    const out = [];
    for (const src of sources) {
        if (src === 'decision') {
            out.push(...(await (0, decisionRetriever_js_1.retrieveDecisions)(workspaceRoot, ctx)));
        }
        else if (src === 'evolution') {
            out.push(...(await (0, evolutionRetriever_js_1.retrieveEvolutionItems)(workspaceRoot, ctx)));
        }
        else if (src === 'constraint') {
            out.push(...(await (0, constraintRetriever_js_1.retrieveConstraints)(workspaceRoot, ctx)));
        }
        else if (src === 'state') {
            out.push(...(await (0, stateRetriever_js_1.retrieveStateItems)(workspaceRoot, ctx)));
        }
        else if (src === 'activity') {
            out.push(...(await (0, activityRetriever_js_1.retrieveActivityItems)(workspaceRoot, ctx)));
        }
    }
    const seen = new Set();
    return out.filter((i) => {
        if (seen.has(i.id)) {
            return false;
        }
        seen.add(i.id);
        return true;
    });
}
async function logPackage(workspaceRoot, pkg) {
    try {
        await (0, io_js_1.writeJsonFile)(path.join((0, paths_js_1.retrievalLogDir)(workspaceRoot), `${pkg.id}.json`), {
            id: pkg.id,
            created_at: pkg.created_at,
            source: pkg.source,
            mode: pkg.project_context.signals.find((s) => s.startsWith('mode:'))?.slice(5),
            domains: pkg.project_context.domains,
            item_ids: pkg.items.map((i) => i.id),
            budget: pkg.budget,
            trigger: pkg.trigger,
            fingerprint: pkg.fingerprint,
            explain: pkg.explain.slice(0, 24),
        });
    }
    catch {
        /* best-effort */
    }
}
/**
 * retrieveContext() — full pipeline: analyze → trigger → plan → retrieve → rank → package.
 */
async function retrieveContext(workspaceRoot, request) {
    const mode = request.mode ?? 'context';
    const req = {
        ...request,
        id: request.id ?? makeRequestId(),
        source: request.source || 'manual',
        mode,
        budget: (0, retrievalPlan_js_1.resolveModeBudget)(mode, request.budget),
    };
    const cached = await (0, contextCache_js_1.readCachedPackage)(workspaceRoot, req);
    if (cached) {
        return cached;
    }
    const ctx = (0, contextAnalyzer_js_1.analyzeProjectContext)(req);
    const trigger = (0, retrievalTrigger_js_1.evaluateRetrievalTrigger)(ctx, req);
    const fpRaw = await (0, contextFingerprint_js_1.buildContextFingerprint)(workspaceRoot, req);
    const fingerprint = { ...fpRaw, hash: (0, contextFingerprint_js_1.fingerprintHash)(fpRaw) };
    if (!trigger.need_retrieval) {
        const pkg = (0, contextBuilder_js_1.buildSkippedContextPackage)({
            source: String(req.source),
            ctx,
            budget: req.budget,
            trigger,
            fingerprint,
        });
        await logPackage(workspaceRoot, pkg);
        return pkg;
    }
    const modePlan = (0, retrievalPlan_js_1.planForMode)(mode, ctx);
    const plan = modePlan ?? (0, retrievalRouter_js_1.buildRetrievalPlan)(ctx);
    const impactGraph = await (0, impactGraph_js_1.readImpactGraph)(workspaceRoot).catch(() => null);
    const raw = await gatherByPlan(workspaceRoot, ctx, plan.sources);
    const ranked = (0, contextRanker_js_1.rankContextItems)(raw, ctx, impactGraph);
    const pkg = (0, contextBuilder_js_1.buildContextPackage)({
        source: String(req.source),
        ctx,
        plan,
        ranked,
        budget: req.budget,
        trigger,
        fingerprint,
    });
    await logPackage(workspaceRoot, pkg);
    await (0, contextCache_js_1.writeCachedPackage)(workspaceRoot, req, pkg);
    return pkg;
}
/** retrieveDecisionContext() — decisions (+ evolution) only. */
async function retrieveDecisionContext(workspaceRoot, request) {
    return retrieveContext(workspaceRoot, {
        ...request,
        source: request.source ?? 'manual',
        mode: request.mode ?? 'context',
        intent: request.intent ?? 'review',
        taskContext: {
            ...request.taskContext,
            text: request.taskContext?.text ?? 'decision context',
        },
    }).then(async (pkg) => {
        if (!pkg.items.some((i) => i.type === 'decision')) {
            const ctx = pkg.project_context;
            const impactGraph = await (0, impactGraph_js_1.readImpactGraph)(workspaceRoot).catch(() => null);
            const raw = [
                ...(await (0, decisionRetriever_js_1.retrieveDecisions)(workspaceRoot, ctx)),
                ...(await (0, evolutionRetriever_js_1.retrieveEvolutionItems)(workspaceRoot, ctx)),
            ];
            const ranked = (0, contextRanker_js_1.rankContextItems)(raw, ctx, impactGraph);
            return (0, contextBuilder_js_1.buildContextPackage)({
                source: pkg.source,
                ctx,
                plan: {
                    sources: ['decision', 'evolution'],
                    priority: { decision: 1, evolution: 2 },
                    reason: ['decision-context'],
                },
                ranked,
                budget: request.budget ?? budgetManager_js_1.DEFAULT_CONTEXT_BUDGET,
                trigger: pkg.trigger,
                fingerprint: pkg.fingerprint,
            });
        }
        return pkg;
    });
}
/** retrieveConstraints() — constraint items (+ stale soft constraints). */
async function retrieveConstraintsContext(workspaceRoot, request = {}) {
    const req = {
        id: makeRequestId(),
        source: request.source ?? 'manual',
        taskContext: request.taskContext,
        intent: request.intent ?? 'review',
        mode: request.mode,
    };
    const ctx = (0, contextAnalyzer_js_1.analyzeProjectContext)(req);
    const impactGraph = await (0, impactGraph_js_1.readImpactGraph)(workspaceRoot).catch(() => null);
    const items = await (0, constraintRetriever_js_1.retrieveConstraints)(workspaceRoot, ctx);
    const ranked = (0, contextRanker_js_1.rankContextItems)(items, ctx, impactGraph);
    const markdown = [
        '# Constraints',
        '',
        ...ranked.items.map((i) => `- **${i.title}**\n  ${i.body}`),
    ].join('\n');
    return {
        workspaceRoot,
        constraints: await (0, constraintRetriever_js_1.listConstraints)(workspaceRoot),
        items: ranked.items,
        markdown,
    };
}
/** Alias matching V1 API name */
exports.retrieveConstraintsApi = retrieveConstraintsContext;
async function buildContextPackageFromRequest(workspaceRoot, request) {
    return retrieveContext(workspaceRoot, request);
}
async function rankContext(workspaceRoot, request, items) {
    const ctx = (0, contextAnalyzer_js_1.analyzeProjectContext)(request);
    const impactGraph = await (0, impactGraph_js_1.readImpactGraph)(workspaceRoot).catch(() => null);
    return (0, contextRanker_js_1.rankContextItems)(items, ctx, impactGraph);
}
/**
 * explainRetrieval() — why these items were included.
 */
async function explainRetrieval(workspaceRoot, request) {
    const pkg = await retrieveContext(workspaceRoot, { ...request, bypassCache: true });
    return {
        workspaceRoot,
        project_context: pkg.project_context,
        plan: pkg.plan,
        trigger: pkg.trigger,
        included: pkg.explain.map((e, idx) => ({
            id: e.id,
            type: pkg.items[idx]?.type ?? 'unknown',
            reason: e.reason,
            score: e.score,
            provenance: pkg.items[idx]?.provenance,
        })),
    };
}
