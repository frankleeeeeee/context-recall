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
exports.ContoriumControlSurface = void 0;
exports.createControlSurface = createControlSurface;
const adapterSync_js_1 = require("../adapterSync.js");
const adapterHook_js_1 = require("../governance/adapterHook.js");
const executionGuard_js_1 = require("../governance/executionGuard.js");
const init_js_1 = require("../governance/init.js");
const internalApi_js_1 = require("../governance/internalApi.js");
const governanceEngine_js_1 = require("../governance/governanceEngine.js");
const changeTracker_js_1 = require("../governance/changeTracker.js");
/**
 * Contorium Control Surface — unified closed-loop entry for IDE / MCP / CLI.
 * Adapters call this layer; state-core remains the single truth engine.
 */
class ContoriumControlSurface {
    workspaceRoot;
    source;
    constructor(workspaceRoot, source) {
        this.workspaceRoot = workspaceRoot;
        this.source = source;
    }
    ctx() {
        return { workspaceRoot: this.workspaceRoot, source: this.source };
    }
    /** Ensure governance seed + lightweight sync (idempotent). */
    async ensureReady() {
        const gov = await (0, init_js_1.ensureGovernanceLayer)(this.workspaceRoot);
        const sync = await (0, adapterSync_js_1.syncWorkspaceState)(this.workspaceRoot, this.source, { skipGitScan: true }).catch(() => ({ updated: false }));
        return {
            governance_initialized: gov.initialized,
            synced: sync.updated === true,
        };
    }
    async getGovernance() {
        await (0, init_js_1.ensureGovernanceLayer)(this.workspaceRoot);
        const governance = await (0, governanceEngine_js_1.getGovernanceSummary)(this.workspaceRoot);
        return { ...this.ctx(), loop: 'governance', governance };
    }
    async checkAction(input) {
        await (0, init_js_1.ensureGovernanceLayer)(this.workspaceRoot);
        const guard = await (0, executionGuard_js_1.preActionCheck)(this.workspaceRoot, input);
        await (0, adapterHook_js_1.recordGuardSession)(this.workspaceRoot, guard, {
            source: `${this.source}:control`,
            target_path: input.target_path,
        });
        return {
            ...this.ctx(),
            loop: 'check',
            guard,
            label: (0, executionGuard_js_1.guardActionLabel)(guard.action),
        };
    }
    async updateIntent(userInput) {
        await (0, init_js_1.ensureGovernanceLayer)(this.workspaceRoot);
        const update = await (0, internalApi_js_1.updateCognitiveFromInput)(this.workspaceRoot, userInput);
        await (0, internalApi_js_1.refreshProjectCognitive)(this.workspaceRoot).catch(() => undefined);
        return { ...this.ctx(), loop: 'intent', update };
    }
    async analyze() {
        const snapshot = await (0, internalApi_js_1.analyzeProject)(this.workspaceRoot);
        return { ...this.ctx(), loop: 'analyze', snapshot };
    }
    async getState() {
        return (0, internalApi_js_1.getProjectState)(this.workspaceRoot);
    }
    /**
     * Full closed loop: governance check → optional audit → cognitive feedback sync.
     * Intent → State → Governance → Execution feedback
     */
    async executeAction(input) {
        await (0, init_js_1.ensureGovernanceLayer)(this.workspaceRoot);
        const hook = await (0, adapterHook_js_1.adapterPreWriteHook)(this.workspaceRoot, input, { strict: input.strict === true, source: `${this.source}:execute` });
        const guard = hook.guard;
        let tracked = false;
        let change_id;
        if (input.audit !== false) {
            const track = await (0, changeTracker_js_1.validateAndTrackChange)(this.workspaceRoot, input, `${this.source}:control-execute`);
            tracked = track.recorded;
            change_id = track.change_id;
        }
        await (0, internalApi_js_1.refreshProjectCognitive)(this.workspaceRoot).catch(() => undefined);
        return {
            ...this.ctx(),
            loop: 'execute',
            allowed: hook.allowed,
            guard,
            label: (0, executionGuard_js_1.guardActionLabel)(guard.action),
            tracked,
            change_id,
            feedback: {
                cognitive_synced: true,
                governance_ready: true,
            },
        };
    }
    /** Detect project-state transitions and enqueue pending decisions. */
    async detectTransition(opts) {
        const { runDecisionEvolutionDetect, publishGitWorkingTreeChanges, } = await Promise.resolve().then(() => __importStar(require('../intelligence/decision-evolution/index.js')));
        if (this.source === 'cli' || this.source === 'mcp') {
            await publishGitWorkingTreeChanges(this.workspaceRoot, this.source).catch(() => undefined);
        }
        const result = await runDecisionEvolutionDetect(this.workspaceRoot, {
            source: this.source,
            sessionId: opts?.sessionId,
            force: opts?.force,
        });
        return { ...this.ctx(), loop: 'detect_transition', result };
    }
    /**
     * Create / refresh Decision Review queue (Candidate → Pending).
     * Runs detect when empty so createReview is not list-only.
     */
    async createReview() {
        const { createDecisionReview, inspectPendingDecisions, runDecisionEvolutionDetect, } = await Promise.resolve().then(() => __importStar(require('../intelligence/decision-evolution/index.js')));
        let listed = await inspectPendingDecisions(this.workspaceRoot, 'waiting_review');
        if (!listed.count) {
            await runDecisionEvolutionDetect(this.workspaceRoot, {
                source: this.source,
                force: false,
            });
            listed = await inspectPendingDecisions(this.workspaceRoot, 'waiting_review');
        }
        const result = await createDecisionReview(this.workspaceRoot);
        return {
            ...this.ctx(),
            loop: 'create_review',
            result: { ...result, count: listed.count, pending: listed.pending },
        };
    }
    /** Human-confirmed Accept Decision into ADR history. */
    async commitDecision(input) {
        const { acceptDecision } = await Promise.resolve().then(() => __importStar(require('../intelligence/decision-evolution/index.js')));
        const result = await acceptDecision(this.workspaceRoot, {
            ...input,
            source: this.source,
        });
        await (0, internalApi_js_1.refreshProjectCognitive)(this.workspaceRoot).catch(() => undefined);
        return { ...this.ctx(), loop: 'commit_decision', result };
    }
    /** Decline a pending decision (human). */
    async ignoreDecision(pendingId) {
        const { ignoreDecision } = await Promise.resolve().then(() => __importStar(require('../intelligence/decision-evolution/index.js')));
        const result = await ignoreDecision(this.workspaceRoot, pendingId);
        return { ...this.ctx(), loop: 'create_review', result: { ignored: !!result, pending: result } };
    }
    /** Read Decision Evolution Graph + waiting pending overlay. */
    async evolveDecision() {
        const { getDecisionEvolution } = await Promise.resolve().then(() => __importStar(require('../intelligence/decision-evolution/index.js')));
        const result = await getDecisionEvolution(this.workspaceRoot);
        return { ...this.ctx(), loop: 'evolve_decision', result };
    }
    /**
     * Retrieval Intelligence — prepare minimal correct context for current AI task.
     * Does not modify decisions; read-only packaging.
     */
    async prepareContext(input) {
        const { retrieveContext } = await Promise.resolve().then(() => __importStar(require('../intelligence/retrieval/index.js')));
        const result = await retrieveContext(this.workspaceRoot, {
            source: this.source,
            mode: input?.mode ?? 'execution',
            intent: input?.intent ?? 'modify',
            taskContext: {
                text: input?.text,
                files: input?.files,
            },
            budget: input?.budget,
        });
        return { ...this.ctx(), loop: 'prepare_context', result };
    }
}
exports.ContoriumControlSurface = ContoriumControlSurface;
function createControlSurface(workspaceRoot, source) {
    return new ContoriumControlSurface(workspaceRoot, source);
}
