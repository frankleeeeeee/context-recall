import type { DecisionCommitInput, DecisionCommitResult, DecisionEvolutionGraph, PendingDecision } from './types.js';
export declare function writePendingDecision(workspaceRoot: string, pending: PendingDecision): Promise<void>;
export declare function readPendingDecision(workspaceRoot: string, id: string): Promise<PendingDecision | null>;
export declare function listPendingDecisions(workspaceRoot: string, status?: PendingDecision['status'] | 'all'): Promise<PendingDecision[]>;
export declare function readDecisionEvolutionGraph(workspaceRoot: string): Promise<DecisionEvolutionGraph | null>;
/** Ignore a pending decision (human chose not to commit). */
export declare function ignorePendingDecision(workspaceRoot: string, pendingId: string): Promise<PendingDecision | null>;
/**
 * Human-confirmed Decision Commit — like a git commit for "why state changed".
 * Never auto-commits from MCP/agent without explicit call after user confirmation.
 */
export declare function commitPendingDecision(workspaceRoot: string, input: DecisionCommitInput): Promise<DecisionCommitResult>;
/** CLI audit: mark older ADR superseded by newer (优化.md 合并决策). */
export declare function mergeSupersededDecisions(workspaceRoot: string, oldId: string, newId: string): Promise<{
    old_id: string;
    new_id: string;
}>;
//# sourceMappingURL=commitManager.d.ts.map