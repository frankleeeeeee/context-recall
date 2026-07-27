import type { DecisionCandidate } from '../candidate/types.js';
import type { PendingDecision, PendingDecisionStatus } from '../types.js';
import type { DecisionCommitInput, DecisionCommitResult } from '../types.js';
/** Spec-facing status (V2 §十). */
export type SpecReviewStatus = 'detected' | 'pending' | 'accepted' | 'ignored' | 'edited';
export declare function toSpecReviewStatus(status: PendingDecisionStatus | string): SpecReviewStatus;
export declare function fromSpecReviewStatus(status: SpecReviewStatus | string): PendingDecisionStatus;
export declare class ReviewManager {
    readonly workspaceRoot: string;
    constructor(workspaceRoot: string);
    /** Persist observe-tier as detected (not yet in user review queue). */
    recordDetected(candidate: DecisionCandidate): Promise<void>;
    /** Enqueue a pending decision for human review (status = pending / waiting_review). */
    enqueue(pending: PendingDecision): Promise<PendingDecision>;
    /** Promote detected → pending (waiting_review). */
    promoteToPending(pendingId: string): Promise<PendingDecision | null>;
    listPending(status?: PendingDecisionStatus | SpecReviewStatus | 'all'): Promise<PendingDecision[]>;
    get(pendingId: string): Promise<PendingDecision | null>;
    accept(input: DecisionCommitInput): Promise<DecisionCommitResult>;
    ignore(pendingId: string): Promise<PendingDecision | null>;
}
export declare function createReviewManager(workspaceRoot: string): ReviewManager;
//# sourceMappingURL=ReviewManager.d.ts.map