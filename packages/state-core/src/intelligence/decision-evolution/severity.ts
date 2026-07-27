/**
 * Severity routing helpers — delegates scoring to Severity Engine.
 * Kept for backward-compatible imports.
 */
import type { EvolutionDomain, StateTransitionEvent } from './types.js';
import type { DecisionSeverity } from './types.js';
import { domainLabel } from './fingerprint.js';
import { scoreDecisionSeverity } from './severity/severityEngine.js';
import type { DecisionCandidate } from './candidate/types.js';
import { DECISION_CANDIDATE_SCHEMA } from './candidate/types.js';

export type { DecisionSeverity };

export interface SeverityOptions {
  largeDeletion?: boolean;
  userIntentText?: string;
  aiDriven?: boolean;
  moduleCount?: number;
}

/** @deprecated Prefer scoreDecisionSeverity via Candidate → Severity Engine. */
export function resolveDecisionSeverity(
  event: StateTransitionEvent,
  opts: SeverityOptions = {},
): DecisionSeverity {
  const before = domainLabel(event.before);
  const after = domainLabel(event.after);
  const stub: DecisionCandidate = {
    schema: DECISION_CANDIDATE_SCHEMA,
    id: `tmp_${event.id}`,
    domain: event.domain,
    transition_label: `${before} → ${after}`,
    before: event.before,
    after: event.after,
    affectedFiles: event.affectedFiles,
    transition_id: event.id,
    sessionId: event.sessionId,
    candidate_score: event.score,
    tier: 'candidate',
    breakdown: {
      state_transition: event.score >= 80 ? 80 : 0,
      architecture_pattern: 0,
      dependency: 0,
      impact: 0,
      historical_conflict: 0,
      raw_total: event.score,
      total: event.score,
    },
    reasons: [],
    confidence: 0.5,
    created_at: event.timestamp,
  };
  return scoreDecisionSeverity({
    candidate: stub,
    largeDeletion: opts.largeDeletion,
    userIntentText: opts.userIntentText,
    aiDriven: opts.aiDriven,
    moduleCount: opts.moduleCount,
  }).severity;
}

export function shouldSurfacePending(severity: DecisionSeverity): boolean {
  return severity !== 'LOW';
}

export function severityRank(severity: DecisionSeverity): number {
  switch (severity) {
    case 'CRITICAL':
      return 4;
    case 'HIGH':
      return 3;
    case 'NORMAL':
      return 2;
    case 'LOW':
    default:
      return 1;
  }
}

export function actionVerbForAccept(): string {
  return 'Accept Decision';
}

export type { EvolutionDomain };
