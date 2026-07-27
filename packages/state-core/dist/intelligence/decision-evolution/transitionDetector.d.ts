import type { ProjectStateSnapshot, StateTransitionEvent } from './types.js';
/** Compare before/after project-state snapshots → state transition facts (not decisions). */
export declare function detectStateTransitions(before: ProjectStateSnapshot | null, after: ProjectStateSnapshot, opts?: {
    sessionId?: string;
    affectedFiles?: string[];
}): StateTransitionEvent[];
export declare function persistStateTransition(workspaceRoot: string, event: StateTransitionEvent): Promise<void>;
export declare function formatTransitionTrigger(event: StateTransitionEvent): string;
//# sourceMappingURL=transitionDetector.d.ts.map