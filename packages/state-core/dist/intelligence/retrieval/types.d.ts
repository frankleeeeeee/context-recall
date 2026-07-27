/**
 * Retrieval Intelligence Layer V1 — Context Intelligence for AI task prep.
 * Rule-first: discover / rank / package / deliver. Never invents facts or auto-decides.
 */
export declare const RETRIEVAL_CONTEXT_PACKAGE_SCHEMA: "retrieval_context_package.v1";
export declare const CONSTRAINT_SCHEMA: "project_constraint.v1";
export type RetrievalSourceKind = 'ide' | 'mcp' | 'cli' | 'agent' | 'manual';
export type RetrievalIntent = 'modify' | 'debug' | 'explain' | 'design' | 'review' | 'unknown';
/** Transfer-style modes upgraded for Context Intelligence (优化.md §八). */
export type RetrievalMode = 'context' | 'handoff' | 'intelligence' | 'history' | 'execution';
export type RetrievalSourceName = 'decision' | 'evolution' | 'constraint' | 'state' | 'activity';
export interface RetrievalTriggerInfo {
    need_retrieval: boolean;
    reasons: string[];
}
export interface ContextFingerprintInfo {
    files: string[];
    git_hash?: string;
    task?: string;
    intent?: string;
    mode?: string;
    hash: string;
}
export interface RetrievalTaskContext {
    text?: string;
    files?: string[];
    changedFiles?: string[];
    language?: string;
}
export interface RetrievalRequest {
    id?: string;
    source: RetrievalSourceKind | string;
    taskContext?: RetrievalTaskContext;
    intent?: RetrievalIntent;
    /** Retrieval / transfer mode — defaults to context. */
    mode?: RetrievalMode;
    /** Soft token budget for the packaged markdown (default 4000 / mode-aware). */
    budget?: number;
    workspaceRoot?: string;
    /** Skip soft cache when true. */
    bypassCache?: boolean;
}
export interface ProjectContext {
    domains: string[];
    entities: string[];
    modules: string[];
    operation: RetrievalIntent;
    risk: 'low' | 'medium' | 'high';
    signals: string[];
}
export interface RetrievalPlan {
    sources: RetrievalSourceName[];
    priority: Partial<Record<RetrievalSourceName, number>>;
    reason: string[];
}
export type RetrievedItemType = 'decision' | 'evolution' | 'constraint' | 'state' | 'activity';
export interface RetrievalProvenance {
    source_kind?: 'adr' | 'constraint' | 'task_session' | 'state' | 'evolution';
    file?: string;
    decision_id?: string;
    constraint_id?: string;
    session_id?: string;
}
export interface RetrievedItem {
    id: string;
    type: RetrievedItemType;
    title: string;
    body: string;
    domain?: string;
    confidence?: number;
    importance?: number;
    freshness?: string;
    stale?: boolean;
    at?: string;
    why_included?: string;
    provenance?: RetrievalProvenance;
    score?: number;
    meta?: Record<string, unknown>;
}
export interface RankedRetrieval {
    items: RetrievedItem[];
    explain: Array<{
        id: string;
        reason: string;
        score: number;
    }>;
}
export interface ContextPackage {
    schema: typeof RETRIEVAL_CONTEXT_PACKAGE_SCHEMA;
    id: string;
    created_at: string;
    source: string;
    project_context: ProjectContext;
    plan: RetrievalPlan;
    markdown: string;
    items: RetrievedItem[];
    budget: {
        limit: number;
        used_estimate: number;
        allocation: Partial<Record<RetrievedItemType, number>>;
    };
    explain: Array<{
        id: string;
        reason: string;
        score: number;
    }>;
    trigger?: RetrievalTriggerInfo;
    fingerprint?: ContextFingerprintInfo;
}
export type ConstraintSeverity = 'critical' | 'high' | 'medium' | 'low';
export type ConstraintType = 'architecture' | 'security' | 'deployment' | 'data' | 'other';
export interface ProjectConstraint {
    schema: typeof CONSTRAINT_SCHEMA;
    id: string;
    constraint: string;
    reason?: string;
    domain?: string;
    type?: ConstraintType;
    severity?: ConstraintSeverity;
    scope?: string;
    active?: boolean;
    created_at?: string;
}
export interface DecisionIndexArtifact {
    schema: 'retrieval_decision_index.v1';
    updated_at: string;
    by_domain: Record<string, string[]>;
    by_id: Record<string, {
        title: string;
        domain?: string;
        confidence?: number;
        freshness?: string;
    }>;
}
export interface EntityIndexArtifact {
    schema: 'retrieval_entity_index.v1';
    updated_at: string;
    /** entity token → decision ids */
    by_entity: Record<string, string[]>;
}
export interface EvolutionIndexArtifact {
    schema: 'retrieval_evolution_index.v1';
    updated_at: string;
    by_domain: Record<string, Array<{
        from: string;
        to: string;
        to_decision_id: string;
        at?: string;
    }>>;
    edge_count: number;
}
//# sourceMappingURL=types.d.ts.map