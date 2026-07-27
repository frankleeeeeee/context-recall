/**
 * Decision Evidence — why the system thinks this may be a decision (优化.md 微调 §2).
 * Keeps Candidate explainable (not a black box).
 */
import type { DomainStateValue, EvolutionDomain } from '../types.js';
import type { CandidateReason, DecisionCandidate } from '../candidate/types.js';
export declare const DECISION_EVIDENCE_SCHEMA: "decision_evidence.v1";
export type EvidenceType = 'state_transition' | 'file_pattern' | 'impact' | 'dependency' | 'historical_conflict' | 'other';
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
/** Build explainable evidence bundle from a scored candidate. */
export declare function buildDecisionEvidence(candidate: DecisionCandidate): DecisionEvidence;
/** Human-readable lines for Ask / IDE "why do you think this is a decision?" */
export declare function formatEvidenceLines(ev: DecisionEvidence | DecisionEvidenceItem[]): string[];
export declare function reasonsToEvidenceItems(reasons: CandidateReason[]): DecisionEvidenceItem[];
/** Flatten evidence for candidate.evidence[] / Ask "为什么提醒我？" */
export declare function evidenceItemsOf(candidate: Pick<DecisionCandidate, 'evidence'> | {
    evidence?: DecisionEvidence | DecisionEvidenceItem[];
}): DecisionEvidenceItem[];
export type { DomainStateValue };
//# sourceMappingURL=evidenceBuilder.d.ts.map