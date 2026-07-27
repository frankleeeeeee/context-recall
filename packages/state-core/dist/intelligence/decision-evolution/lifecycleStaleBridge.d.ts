import type { StateTransitionEvent } from './types.js';
export interface StaleMarkResult {
    marked: string[];
    transition_ids: string[];
}
/**
 * Mark conflicting historical decisions stale so Lifecycle review queue picks them up.
 */
export declare function markConflictingDecisionsStale(workspaceRoot: string, transitions: StateTransitionEvent[]): Promise<StaleMarkResult>;
/** Find prior ADR id most likely superseded by this pending transition (for evolution edge). */
export declare function findSupersededDecisionId(workspaceRoot: string, domain: string, beforeLabel: string): Promise<string | undefined>;
//# sourceMappingURL=lifecycleStaleBridge.d.ts.map