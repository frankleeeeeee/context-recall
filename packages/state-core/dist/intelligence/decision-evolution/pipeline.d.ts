import { readProjectState } from './stateAnalyzer.js';
import { type TaskSessionSource } from './taskSessionManager.js';
import type { DecisionEvolutionDetectResult, DecisionEvolutionGraph, PendingDecision } from './types.js';
export interface RunDecisionEvolutionOptions {
    sessionId?: string;
    source?: string;
    /** When true, always rewrite project-state even if fingerprint unchanged. */
    force?: boolean;
    affectedFiles?: string[];
    /** Polish pending summaries with LLM (ask_enhance) when enabled. */
    enhanceWithAi?: boolean;
    /** Finish idle task session before detect (TaskBoundaryDetector). */
    checkTaskBoundary?: boolean;
    idleMs?: number;
    aiOperationActive?: boolean;
}
/**
 * Decision Evolution Pipeline — Detect stage.
 * Change observation → task session → state transition → pending (human review).
 */
export declare function runDecisionEvolutionDetect(workspaceRoot: string, opts?: RunDecisionEvolutionOptions): Promise<DecisionEvolutionDetectResult>;
/** Inspect pending decisions awaiting human review. */
export declare function inspectPendingDecisions(workspaceRoot: string, status?: PendingDecision['status'] | 'all'): Promise<{
    workspaceRoot: string;
    count: number;
    pending: PendingDecision[];
}>;
/**
 * L4 Lifecycle — review a single pending decision (or list if id omitted).
 * 优化.md: reviewDecision()
 */
export declare function reviewDecision(workspaceRoot: string, pendingId?: string): Promise<{
    workspaceRoot: string;
    pending: PendingDecision | null;
    queue: PendingDecision[];
}>;
/** Retrieve Decision Evolution Graph (+ optional pending overlay). */
export declare function getDecisionEvolution(workspaceRoot: string): Promise<{
    workspaceRoot: string;
    graph: DecisionEvolutionGraph | null;
    pending_waiting: PendingDecision[];
    project_state: Awaited<ReturnType<typeof readProjectState>>;
}>;
/** Ensure a task session exists before recording IDE/MCP changes (unified ID via TaskSessionManager). */
export declare function ensureEvolutionTaskSession(workspaceRoot: string, source?: TaskSessionSource | string): Promise<string>;
//# sourceMappingURL=pipeline.d.ts.map