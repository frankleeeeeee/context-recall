import type { PendingDecision, StateTransitionEvent } from './types.js';
import type { CandidateGenerationContext } from './candidate/types.js';
export interface DetectPendingOptions extends CandidateGenerationContext {
    enhanceWithAi?: boolean;
}
export declare function detectPendingDecisionsAsync(transitions: StateTransitionEvent[], opts: DetectPendingOptions): Promise<PendingDecision[]>;
export declare function detectPendingDecisions(_transitions?: StateTransitionEvent[], _opts?: Omit<DetectPendingOptions, 'workspaceRoot'> & {
    workspaceRoot?: string;
}): PendingDecision[];
//# sourceMappingURL=decisionDetector.d.ts.map