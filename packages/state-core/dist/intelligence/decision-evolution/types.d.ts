/**
 * Decision Evolution Pipeline — Detect → Review → Commit → Evolution
 * Bridges Understanding → Intelligence → Lifecycle → Governance without replacing L1–L7.
 */
export declare const PROJECT_STATE_SCHEMA: "project_state.v1";
export declare const STATE_TRANSITION_SCHEMA: "state_transition.v1";
export declare const PENDING_DECISION_SCHEMA: "pending_decision.v1";
export declare const DECISION_EVOLUTION_GRAPH_SCHEMA: "decision_evolution_graph.v1";
/** Domains scored for architectural significance (优化.md decision-score). */
export type EvolutionDomain = 'database' | 'authentication' | 'security' | 'architecture' | 'api_contract' | 'cache' | 'deployment' | 'dependency' | 'config' | 'ui' | 'other';
/**
 * Spec status (V2): detected → pending → accepted → ignored
 * Storage aliases: waiting_review (=pending), committed (=accepted)
 */
export type PendingDecisionStatus = 'detected' | 'pending' | 'waiting_review' | 'accepted' | 'committed' | 'ignored' | 'edited';
/** UX routing — see severity.ts / 优化.md */
export type DecisionSeverity = 'LOW' | 'NORMAL' | 'HIGH' | 'CRITICAL';
export interface DomainStateValue {
    type?: string;
    [key: string]: unknown;
}
/** Compact architectural fingerprint of the project at a point in time. */
export interface ProjectStateSnapshot {
    schema: typeof PROJECT_STATE_SCHEMA;
    updated_at: string;
    fingerprint: string;
    domains: Partial<Record<EvolutionDomain, DomainStateValue>>;
    signals: string[];
    source_files: string[];
    /** package.json dependency names — used for core-dep diff (优化.md 第三层). */
    package_deps?: string[];
}
export interface StateTransitionEvent {
    schema: typeof STATE_TRANSITION_SCHEMA;
    id: string;
    type: 'state_transition';
    domain: EvolutionDomain;
    before: DomainStateValue | string | null;
    after: DomainStateValue | string | null;
    affectedFiles: string[];
    sessionId?: string;
    timestamp: string;
    score: number;
}
export interface PendingDecisionSummary {
    decision: string;
    possibleWhy: string;
    alternatives: string[];
    tradeoffs: string[];
    impact: string[];
}
export interface PendingDecision {
    schema: typeof PENDING_DECISION_SCHEMA;
    id: string;
    trigger: string;
    domain: EvolutionDomain;
    confidence: number;
    /** CandidateScore total */
    score: number;
    /** Sidebar / popup routing from Severity Engine */
    severity: DecisionSeverity;
    status: PendingDecisionStatus;
    transition_id: string;
    generatedSummary: PendingDecisionSummary;
    before: DomainStateValue | string | null;
    after: DomainStateValue | string | null;
    affectedFiles: string[];
    created_at: string;
    updated_at: string;
    committed_decision_id?: string;
    source?: string;
    sessionId?: string;
    /** Candidate Generator metadata */
    candidate_id?: string;
    candidate_tier?: 'ignore' | 'observe' | 'candidate';
    candidate_breakdown?: {
        state_transition: number;
        architecture_pattern: number;
        dependency: number;
        impact: number;
        historical_conflict: number;
        raw_total?: number;
        total: number;
    };
    candidate_reasons?: string[];
    /** Severity Engine metadata */
    severity_score?: number;
    severity_breakdown?: {
        domain_weight: number;
        blast_radius: number;
        irreversibility: number;
        intent_confidence: number;
        historical_importance: number;
        frequency_penalty?: number;
        total: number;
    };
    /**
     * Evidence for Review — why Contorium reminded the user.
     * Prefer `evidence.evidence[]` items with `{ type, reason }`.
     */
    evidence?: import('./evidence/evidenceBuilder.js').DecisionEvidence;
}
export interface DecisionCommitInput {
    pending_id: string;
    /** Optional human edits before commit. */
    decision?: string;
    why?: string;
    alternatives?: string[];
    tradeoffs?: string[];
    impact?: string[];
    source?: string;
}
export interface DecisionEvolutionEdge {
    from_decision_id?: string;
    to_decision_id: string;
    transition_id: string;
    domain: EvolutionDomain;
    /** State labels — SQLite → PostgreSQL chain (V2 §十三) */
    from?: string;
    to?: string;
    from_state?: string;
    to_state?: string;
    at: string;
}
export interface DecisionEvolutionGraph {
    schema: typeof DECISION_EVOLUTION_GRAPH_SCHEMA;
    updated_at: string;
    edges: DecisionEvolutionEdge[];
    pending_ids: string[];
    transition_ids: string[];
}
export interface DecisionEvolutionDetectResult {
    workspaceRoot: string;
    previous: ProjectStateSnapshot | null;
    current: ProjectStateSnapshot;
    transitions: StateTransitionEvent[];
    pending: PendingDecision[];
    skipped: boolean;
    reason?: string;
}
export interface DecisionCommitResult {
    workspaceRoot: string;
    pending_id: string;
    decision_id: string;
    adr_path: string;
    status: 'committed';
    /** Snapshot confidence at Accept time (for later lifecycle trust decay). */
    confidence: number;
}
//# sourceMappingURL=types.d.ts.map