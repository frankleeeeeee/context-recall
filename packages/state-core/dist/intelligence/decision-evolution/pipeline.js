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
exports.runDecisionEvolutionDetect = runDecisionEvolutionDetect;
exports.inspectPendingDecisions = inspectPendingDecisions;
exports.reviewDecision = reviewDecision;
exports.getDecisionEvolution = getDecisionEvolution;
exports.ensureEvolutionTaskSession = ensureEvolutionTaskSession;
const io_js_1 = require("../dimensions/io.js");
const decisionDetector_js_1 = require("./decisionDetector.js");
const commitManager_js_1 = require("./commitManager.js");
const stateAnalyzer_js_1 = require("./stateAnalyzer.js");
const transitionDetector_js_1 = require("./transitionDetector.js");
const paths_js_1 = require("./paths.js");
const taskBoundary_js_1 = require("./taskBoundary.js");
const taskSessionManager_js_1 = require("./taskSessionManager.js");
const architecturePattern_js_1 = require("./candidate/architecturePattern.js");
const types_js_1 = require("./types.js");
/**
 * Decision Evolution Pipeline — Detect stage.
 * Change observation → task session → state transition → pending (human review).
 */
async function runDecisionEvolutionDetect(workspaceRoot, opts = {}) {
    let sessionId = opts.sessionId;
    if (opts.checkTaskBoundary) {
        const boundary = await (0, taskBoundary_js_1.detectTaskBoundary)(workspaceRoot, {
            idleMs: opts.idleMs,
            aiOperationActive: opts.aiOperationActive,
        });
        if (boundary.taskId) {
            sessionId = sessionId ?? boundary.taskId;
        }
    }
    if (!sessionId) {
        const source = opts.source ?? 'ide';
        sessionId = await (0, taskSessionManager_js_1.resolveSharedTaskSessionId)(workspaceRoot, source);
    }
    const previous = await (0, stateAnalyzer_js_1.readProjectState)(workspaceRoot);
    const current = await (0, stateAnalyzer_js_1.buildProjectState)(workspaceRoot);
    const taskFiles = opts.affectedFiles?.length
        ? opts.affectedFiles
        : await (0, taskBoundary_js_1.collectTaskAffectedFiles)(workspaceRoot, sessionId);
    const largeDeletion = await (0, taskBoundary_js_1.taskHasLargeDeletion)(workspaceRoot, sessionId);
    const fingerprintUnchanged = !opts.force && !!previous && previous.fingerprint === current.fingerprint;
    // Still run Candidate Generator when architecture-pattern files changed in the task
    // even if project-state fingerprint is stable (优化.md: Change → Candidate).
    const { detectArchitecturePatterns } = await Promise.resolve().then(() => __importStar(require('./candidate/architecturePattern.js')));
    const patternBoost = detectArchitecturePatterns(taskFiles).points > 0;
    if (fingerprintUnchanged && !patternBoost && !largeDeletion) {
        await (0, stateAnalyzer_js_1.writeProjectState)(workspaceRoot, current);
        return {
            workspaceRoot,
            previous,
            current,
            transitions: [],
            pending: [],
            skipped: true,
            reason: 'project-state fingerprint unchanged',
        };
    }
    const transitions = (0, transitionDetector_js_1.detectStateTransitions)(previous, current, {
        sessionId,
        affectedFiles: taskFiles.length ? taskFiles : current.source_files,
    });
    for (const t of transitions) {
        await (0, transitionDetector_js_1.persistStateTransition)(workspaceRoot, t);
    }
    const pending = await (0, decisionDetector_js_1.detectPendingDecisionsAsync)(transitions, {
        workspaceRoot,
        source: opts.source,
        sessionId,
        affectedFiles: taskFiles.length ? taskFiles : current.source_files,
        enhanceWithAi: opts.enhanceWithAi === true,
        largeDeletion,
        dependencySignals: current.signals,
        previousDeps: previous?.package_deps,
        addedCoreDeps: (0, architecturePattern_js_1.detectAddedCoreDeps)(previous?.package_deps, current.package_deps),
    });
    for (const p of pending) {
        const { createReviewManager } = await Promise.resolve().then(() => __importStar(require('./review/ReviewManager.js')));
        await createReviewManager(workspaceRoot).enqueue(p);
    }
    // Phase 3: conflicting historical decisions → Lifecycle stale / review queue
    if (transitions.length) {
        const { markConflictingDecisionsStale } = await Promise.resolve().then(() => __importStar(require('./lifecycleStaleBridge.js')));
        await markConflictingDecisionsStale(workspaceRoot, transitions).catch(() => undefined);
    }
    if (pending.length || transitions.length) {
        const existing = (await (0, commitManager_js_1.readDecisionEvolutionGraph)(workspaceRoot)) ?? {
            schema: types_js_1.DECISION_EVOLUTION_GRAPH_SCHEMA,
            updated_at: new Date().toISOString(),
            edges: [],
            pending_ids: [],
            transition_ids: [],
        };
        const graph = {
            ...existing,
            updated_at: new Date().toISOString(),
            pending_ids: [
                ...new Set([...existing.pending_ids, ...pending.map((p) => p.id)]),
            ].slice(-128),
            transition_ids: [
                ...new Set([...existing.transition_ids, ...transitions.map((t) => t.id)]),
            ].slice(-256),
        };
        await (0, io_js_1.writeJsonFile)((0, paths_js_1.decisionEvolutionGraphPath)(workspaceRoot), graph);
        await Promise.resolve().then(() => __importStar(require('../retrieval/index/evolutionIndex.js'))).then((m) => m.rebuildEvolutionIndex(workspaceRoot))
            .catch(() => undefined);
    }
    await (0, stateAnalyzer_js_1.writeProjectState)(workspaceRoot, current);
    return {
        workspaceRoot,
        previous,
        current,
        transitions,
        pending,
        skipped: false,
    };
}
/** Inspect pending decisions awaiting human review. */
async function inspectPendingDecisions(workspaceRoot, status = 'waiting_review') {
    const pending = await (0, commitManager_js_1.listPendingDecisions)(workspaceRoot, status);
    return { workspaceRoot, count: pending.length, pending };
}
/**
 * L4 Lifecycle — review a single pending decision (or list if id omitted).
 * 优化.md: reviewDecision()
 */
async function reviewDecision(workspaceRoot, pendingId) {
    const queue = await (0, commitManager_js_1.listPendingDecisions)(workspaceRoot, 'waiting_review');
    if (!pendingId) {
        return { workspaceRoot, pending: queue[0] ?? null, queue };
    }
    const pending = await (0, commitManager_js_1.readPendingDecision)(workspaceRoot, pendingId);
    return {
        workspaceRoot,
        pending: pending?.status === 'waiting_review' ? pending : pending,
        queue,
    };
}
/** Retrieve Decision Evolution Graph (+ optional pending overlay). */
async function getDecisionEvolution(workspaceRoot) {
    const [graph, pending_waiting, project_state] = await Promise.all([
        (0, commitManager_js_1.readDecisionEvolutionGraph)(workspaceRoot),
        (0, commitManager_js_1.listPendingDecisions)(workspaceRoot, 'waiting_review'),
        (0, stateAnalyzer_js_1.readProjectState)(workspaceRoot),
    ]);
    return { workspaceRoot, graph, pending_waiting, project_state };
}
/** Ensure a task session exists before recording IDE/MCP changes (unified ID via TaskSessionManager). */
async function ensureEvolutionTaskSession(workspaceRoot, source = 'ide') {
    const src = source || 'ide';
    return (0, taskSessionManager_js_1.resolveSharedTaskSessionId)(workspaceRoot, src);
}
