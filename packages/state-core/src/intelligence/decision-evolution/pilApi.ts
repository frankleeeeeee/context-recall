/**
 * L4 PIL API surface (V2 §十四) — thin aliases over Decision Evolution pipeline.
 */
import { runDecisionEvolutionDetect, type RunDecisionEvolutionOptions } from './pipeline.js';
import { createReviewManager, type SpecReviewStatus } from './review/ReviewManager.js';
import {
  commitPendingDecision,
  ignorePendingDecision,
  listPendingDecisions,
} from './commitManager.js';
import { getDecisionEvolution, reviewDecision } from './pipeline.js';
import type { DecisionCommitInput, PendingDecision } from './types.js';

/** detectTransition() — Detect stage */
export async function detectTransition(
  workspaceRoot: string,
  opts?: RunDecisionEvolutionOptions,
) {
  return runDecisionEvolutionDetect(workspaceRoot, opts);
}

/**
 * createDecisionReview() — ensure pending reviews exist after detect,
 * or promote/list queue for human review.
 */
export async function createDecisionReview(
  workspaceRoot: string,
  opts?: { pending_id?: string; run_detect?: boolean },
) {
  if (opts?.run_detect) {
    await runDecisionEvolutionDetect(workspaceRoot, { source: 'manual' });
  }
  const mgr = createReviewManager(workspaceRoot);
  if (opts?.pending_id) {
    const promoted = await mgr.promoteToPending(opts.pending_id);
    return {
      workspaceRoot,
      pending: promoted,
      queue: await mgr.listPending('pending'),
    };
  }
  return reviewDecision(workspaceRoot);
}

/** getPendingDecisions() */
export async function getPendingDecisions(
  workspaceRoot: string,
  status: PendingDecision['status'] | SpecReviewStatus | 'all' = 'pending',
) {
  const mgr = createReviewManager(workspaceRoot);
  const pending = await mgr.listPending(status);
  return { workspaceRoot, count: pending.length, pending };
}

/** acceptDecision() — human confirmed only */
export async function acceptDecision(workspaceRoot: string, input: DecisionCommitInput) {
  return commitPendingDecision(workspaceRoot, input);
}

/** ignoreDecision() */
export async function ignoreDecision(workspaceRoot: string, pendingId: string) {
  return ignorePendingDecision(workspaceRoot, pendingId);
}

export { getDecisionEvolution, listPendingDecisions, reviewDecision };
