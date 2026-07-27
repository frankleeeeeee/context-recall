import type { AdapterKind } from '../types.js';
import { getProjectState } from '../governance/internalApi.js';
import type { ControlAnalyzeResult, ControlCheckResult, ControlDecisionEvolutionResult, ControlExecuteInput, ControlExecuteResult, ControlGovernanceResult, ControlIntentResult, ControlRetrievalResult } from './types.js';
import type { PreActionCheckInput } from '../governance/types.js';
/**
 * Contorium Control Surface — unified closed-loop entry for IDE / MCP / CLI.
 * Adapters call this layer; state-core remains the single truth engine.
 */
export declare class ContoriumControlSurface {
    readonly workspaceRoot: string;
    readonly source: AdapterKind;
    constructor(workspaceRoot: string, source: AdapterKind);
    private ctx;
    /** Ensure governance seed + lightweight sync (idempotent). */
    ensureReady(): Promise<{
        governance_initialized: boolean;
        synced: boolean;
    }>;
    getGovernance(): Promise<ControlGovernanceResult>;
    checkAction(input: PreActionCheckInput): Promise<ControlCheckResult>;
    updateIntent(userInput: string): Promise<ControlIntentResult>;
    analyze(): Promise<ControlAnalyzeResult>;
    getState(): Promise<Awaited<ReturnType<typeof getProjectState>>>;
    /**
     * Full closed loop: governance check → optional audit → cognitive feedback sync.
     * Intent → State → Governance → Execution feedback
     */
    executeAction(input: ControlExecuteInput): Promise<ControlExecuteResult>;
    /** Detect project-state transitions and enqueue pending decisions. */
    detectTransition(opts?: {
        sessionId?: string;
        force?: boolean;
    }): Promise<ControlDecisionEvolutionResult>;
    /**
     * Create / refresh Decision Review queue (Candidate → Pending).
     * Runs detect when empty so createReview is not list-only.
     */
    createReview(): Promise<ControlDecisionEvolutionResult>;
    /** Human-confirmed Accept Decision into ADR history. */
    commitDecision(input: {
        pending_id: string;
        decision?: string;
        why?: string;
        alternatives?: string[];
        tradeoffs?: string[];
        impact?: string[];
    }): Promise<ControlDecisionEvolutionResult>;
    /** Decline a pending decision (human). */
    ignoreDecision(pendingId: string): Promise<ControlDecisionEvolutionResult>;
    /** Read Decision Evolution Graph + waiting pending overlay. */
    evolveDecision(): Promise<ControlDecisionEvolutionResult>;
    /**
     * Retrieval Intelligence — prepare minimal correct context for current AI task.
     * Does not modify decisions; read-only packaging.
     */
    prepareContext(input?: {
        text?: string;
        files?: string[];
        intent?: string;
        mode?: string;
        budget?: number;
    }): Promise<ControlRetrievalResult>;
}
export declare function createControlSurface(workspaceRoot: string, source: AdapterKind): ContoriumControlSurface;
//# sourceMappingURL=controlSurface.d.ts.map