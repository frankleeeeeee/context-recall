/**
 * Decision Evidence — why the system thinks this may be a decision (优化.md 微调 §2).
 * Keeps Candidate explainable (not a black box).
 */
import type { DomainStateValue, EvolutionDomain } from '../types.js';
import { domainLabel } from '../fingerprint.js';
import type { CandidateReason, DecisionCandidate } from '../candidate/types.js';

export const DECISION_EVIDENCE_SCHEMA = 'decision_evidence.v1' as const;

export type EvidenceType =
  | 'state_transition'
  | 'file_pattern'
  | 'impact'
  | 'dependency'
  | 'historical_conflict'
  | 'other';

export interface DecisionEvidenceItem {
  type: EvidenceType;
  /** Why this evidence supports a decision candidate (preferred field). */
  reason: string;
  /** @deprecated alias of reason — kept for older readers */
  detail?: string;
  before?: string;
  after?: string;
  files?: string[];
  modules?: number;
  points?: number;
}

export interface DecisionEvidence {
  schema: typeof DECISION_EVIDENCE_SCHEMA;
  candidate_id: string;
  domain: EvolutionDomain;
  summary: string;
  evidence: DecisionEvidenceItem[];
  created_at: string;
}

function mapReasonCode(code: string): EvidenceType {
  switch (code) {
    case 'state_transition':
      return 'state_transition';
    case 'architecture_pattern':
      return 'file_pattern';
    case 'impact':
      return 'impact';
    case 'dependency':
      return 'dependency';
    case 'historical_conflict':
      return 'historical_conflict';
    default:
      return 'other';
  }
}

/** Build explainable evidence bundle from a scored candidate. */
export function buildDecisionEvidence(candidate: DecisionCandidate): DecisionEvidence {
  const evidence: DecisionEvidenceItem[] = [];

  const before = domainLabel(candidate.before);
  const after = domainLabel(candidate.after);
  if (before !== after) {
    const reason = `${candidate.domain} changed ${before}→${after}`;
    evidence.push({
      type: 'state_transition',
      reason,
      detail: reason,
      before,
      after,
      points: candidate.breakdown.state_transition,
    });
  }

  for (const r of candidate.reasons) {
    const type = mapReasonCode(r.code);
    if (type === 'state_transition' && evidence.some((e) => e.type === 'state_transition')) {
      continue;
    }
    const item: DecisionEvidenceItem = {
      type,
      reason: r.detail,
      detail: r.detail,
      points: r.points,
    };
    if (type === 'file_pattern') {
      item.files = candidate.affectedFiles.slice(0, 8);
    }
    if (type === 'impact') {
      item.modules = candidate.affectedFiles.length;
    }
    evidence.push(item);
  }

  return {
    schema: DECISION_EVIDENCE_SCHEMA,
    candidate_id: candidate.id,
    domain: candidate.domain,
    summary: `Candidate ${candidate.domain}: ${candidate.transition_label} (score ${candidate.candidate_score})`,
    evidence,
    created_at: candidate.created_at,
  };
}

/** Human-readable lines for Ask / IDE "why do you think this is a decision?" */
export function formatEvidenceLines(ev: DecisionEvidence | DecisionEvidenceItem[]): string[] {
  const items = Array.isArray(ev) ? ev : ev.evidence;
  return items.map((e) => {
    const reason = e.reason || e.detail || '';
    if (e.type === 'state_transition' && e.before && e.after) {
      return `· ${e.type}: ${e.before} → ${e.after}`;
    }
    if (e.files?.length) {
      return `· ${e.type}: ${reason} [${e.files.slice(0, 3).join(', ')}]`;
    }
    return `· ${e.type}: ${reason}`;
  });
}

export function reasonsToEvidenceItems(reasons: CandidateReason[]): DecisionEvidenceItem[] {
  return reasons.map((r) => ({
    type: mapReasonCode(r.code),
    reason: r.detail,
    detail: r.detail,
    points: r.points,
  }));
}

/** Flatten evidence for candidate.evidence[] / Ask "为什么提醒我？" */
export function evidenceItemsOf(
  candidate: Pick<DecisionCandidate, 'evidence'> | { evidence?: DecisionEvidence | DecisionEvidenceItem[] },
): DecisionEvidenceItem[] {
  const ev = candidate.evidence;
  if (!ev) {
    return [];
  }
  if (Array.isArray(ev)) {
    return ev;
  }
  return ev.evidence ?? [];
}

export type { DomainStateValue };
