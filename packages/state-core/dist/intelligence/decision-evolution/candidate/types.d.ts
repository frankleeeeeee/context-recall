/**
 * Decision Candidate + Severity model types (优化.md V1 — rule-first, no LLM).
 */
import type { DecisionSeverity, EvolutionDomain, DomainStateValue } from '../types.js';
export declare const DECISION_CANDIDATE_SCHEMA: "decision_candidate.v1";
export type CandidateTier = 'ignore' | 'observe' | 'candidate';
export interface CandidateScoreBreakdown {
    state_transition: number;
    architecture_pattern: number;
    dependency: number;
    impact: number;
    historical_conflict: number;
    /** Raw additive total (for evidence display) */
    raw_total: number;
    /** Normalized 0–100 score used for tiering */
    total: number;
}
export interface CandidateReason {
    code: string;
    detail: string;
    points: number;
}
export interface DecisionCandidate {
    schema: typeof DECISION_CANDIDATE_SCHEMA;
    id: string;
    domain: EvolutionDomain;
    transition_label: string;
    before: DomainStateValue | string | null;
    after: DomainStateValue | string | null;
    affectedFiles: string[];
    transition_id?: string;
    sessionId?: string;
    candidate_score: number;
    tier: CandidateTier;
    breakdown: CandidateScoreBreakdown;
    reasons: CandidateReason[];
    confidence: number;
    created_at: string;
    /**
     * Flat evidence list — answers "为什么提醒我？"
     * e.g. `{ type: "state_transition", reason: "database changed sqlite→postgresql" }`
     */
    evidence?: import('../evidence/evidenceBuilder.js').DecisionEvidenceItem[];
}
export interface SeverityScoreBreakdown {
    domain_weight: number;
    blast_radius: number;
    irreversibility: number;
    intent_confidence: number;
    historical_importance: number;
    /** Negative when domain churns often (微调 FrequencyPenalty) */
    frequency_penalty: number;
    total: number;
}
export interface SeverityScoreResult {
    severity: DecisionSeverity;
    score: number;
    breakdown: SeverityScoreBreakdown;
    reasons: string[];
}
export interface CandidateGenerationContext {
    workspaceRoot: string;
    affectedFiles: string[];
    /** Explicit user intent text if known (e.g. focus / capture). */
    userIntentText?: string;
    /** AI-driven change without explicit user instruction. */
    aiDriven?: boolean;
    largeDeletion?: boolean;
    sessionId?: string;
    source?: string;
    /** Project-state / fingerprint signals (e.g. deps:database:postgresql). */
    dependencySignals?: string[];
    /** Previous package.json dependency names (for core-dep add detection). */
    previousDeps?: Record<string, string> | string[];
    /** Explicitly detected newly-added core deps (redis, prisma, …). */
    addedCoreDeps?: string[];
}
//# sourceMappingURL=types.d.ts.map