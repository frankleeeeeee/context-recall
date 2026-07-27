/**
 * Review Manager (V2 §十) — Candidate → Pending Decision → User Review.
 * Spec status names: detected → pending → accepted → ignored
 * Storage keeps waiting_review / committed for backward compatibility.
 */
import { writeJsonFile } from '../../dimensions/io.js';
import * as path from 'node:path';
import { contoraRoot } from '../../paths.js';
import type { DecisionCandidate } from '../candidate/types.js';
import type { PendingDecision, PendingDecisionStatus } from '../types.js';
import {
  ignorePendingDecision,
  listPendingDecisions,
  readPendingDecision,
  writePendingDecision,
  commitPendingDecision,
} from '../commitManager.js';
import type { DecisionCommitInput, DecisionCommitResult } from '../types.js';

/** Spec-facing status (V2 §十). */
export type SpecReviewStatus = 'detected' | 'pending' | 'accepted' | 'ignored' | 'edited';

export function toSpecReviewStatus(status: PendingDecisionStatus | string): SpecReviewStatus {
  switch (status) {
    case 'detected':
      return 'detected';
    case 'pending':
    case 'waiting_review':
      return 'pending';
    case 'accepted':
    case 'committed':
      return 'accepted';
    case 'ignored':
      return 'ignored';
    case 'edited':
      return 'edited';
    default:
      return 'pending';
  }
}

export function fromSpecReviewStatus(status: SpecReviewStatus | string): PendingDecisionStatus {
  switch (status) {
    case 'detected':
      return 'detected';
    case 'pending':
      return 'waiting_review';
    case 'accepted':
      return 'committed';
    case 'ignored':
      return 'ignored';
    case 'edited':
      return 'edited';
    case 'waiting_review':
      return 'waiting_review';
    case 'committed':
      return 'committed';
    default:
      return 'waiting_review';
  }
}

async function persistDetectedCandidate(
  workspaceRoot: string,
  candidate: DecisionCandidate,
): Promise<void> {
  const dir = path.join(contoraRoot(workspaceRoot), 'lifecycle', 'observed-candidates');
  await writeJsonFile(path.join(dir, `${candidate.id}.json`), {
    ...candidate,
    review_status: 'detected',
  });
}

export class ReviewManager {
  constructor(readonly workspaceRoot: string) {}

  /** Persist observe-tier as detected (not yet in user review queue). */
  async recordDetected(candidate: DecisionCandidate): Promise<void> {
    await persistDetectedCandidate(this.workspaceRoot, candidate);
  }

  /** Enqueue a pending decision for human review (status = pending / waiting_review). */
  async enqueue(pending: PendingDecision): Promise<PendingDecision> {
    const next: PendingDecision = {
      ...pending,
      status: pending.status === 'detected' ? 'detected' : 'waiting_review',
      updated_at: new Date().toISOString(),
    };
    await writePendingDecision(this.workspaceRoot, next);
    return next;
  }

  /** Promote detected → pending (waiting_review). */
  async promoteToPending(pendingId: string): Promise<PendingDecision | null> {
    const p = await readPendingDecision(this.workspaceRoot, pendingId);
    if (!p || (p.status !== 'detected' && p.status !== 'waiting_review')) {
      return p;
    }
    const next: PendingDecision = {
      ...p,
      status: 'waiting_review',
      updated_at: new Date().toISOString(),
    };
    await writePendingDecision(this.workspaceRoot, next);
    return next;
  }

  async listPending(
    status: PendingDecisionStatus | SpecReviewStatus | 'all' = 'pending',
  ): Promise<PendingDecision[]> {
    if (status === 'all') {
      return listPendingDecisions(this.workspaceRoot, 'all');
    }
    const storage = fromSpecReviewStatus(status as SpecReviewStatus);
    const primary = await listPendingDecisions(this.workspaceRoot, storage);
    // Also match legacy alias when asking for pending
    if (storage === 'waiting_review') {
      const detected = await listPendingDecisions(this.workspaceRoot, 'detected');
      return [...primary, ...detected.filter((d) => d.status === 'detected')].sort((a, b) =>
        b.created_at.localeCompare(a.created_at),
      );
    }
    if (storage === 'committed') {
      const accepted = await listPendingDecisions(this.workspaceRoot, 'accepted');
      return [...primary, ...accepted];
    }
    return primary;
  }

  async get(pendingId: string): Promise<PendingDecision | null> {
    return readPendingDecision(this.workspaceRoot, pendingId);
  }

  async accept(input: DecisionCommitInput): Promise<DecisionCommitResult> {
    return commitPendingDecision(this.workspaceRoot, input);
  }

  async ignore(pendingId: string): Promise<PendingDecision | null> {
    return ignorePendingDecision(this.workspaceRoot, pendingId);
  }
}

export function createReviewManager(workspaceRoot: string): ReviewManager {
  return new ReviewManager(workspaceRoot);
}
