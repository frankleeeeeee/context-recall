/**
 * L4 PIL API surface (V2 §十四) — thin aliases over Decision Evolution pipeline.
 */
import { type RunDecisionEvolutionOptions } from './pipeline.js';
import { type SpecReviewStatus } from './review/ReviewManager.js';
import { listPendingDecisions } from './commitManager.js';
import { getDecisionEvolution, reviewDecision } from './pipeline.js';
import type { DecisionCommitInput, PendingDecision } from './types.js';
/** detectTransition() — Detect stage */
export declare function detectTransition(workspaceRoot: string, opts?: RunDecisionEvolutionOptions): Promise<import("./types.js").DecisionEvolutionDetectResult>;
/**
 * createDecisionReview() — ensure pending reviews exist after detect,
 * or promote/list queue for human review.
 */
export declare function createDecisionReview(workspaceRoot: string, opts?: {
    pending_id?: string;
    run_detect?: boolean;
}): Promise<{
    workspaceRoot: string;
    pending: PendingDecision | null;
    queue: PendingDecision[];
}>;
/** getPendingDecisions() */
export declare function getPendingDecisions(workspaceRoot: string, status?: PendingDecision['status'] | SpecReviewStatus | 'all'): Promise<{
    workspaceRoot: string;
    count: number;
    pending: PendingDecision[];
}>;
/** acceptDecision() — human confirmed only */
export declare function acceptDecision(workspaceRoot: string, input: DecisionCommitInput): Promise<import("./types.js").DecisionCommitResult>;
/** ignoreDecision() */
export declare function ignoreDecision(workspaceRoot: string, pendingId: string): Promise<PendingDecision | null>;
export { getDecisionEvolution, listPendingDecisions, reviewDecision };
//# sourceMappingURL=pilApi.d.ts.map