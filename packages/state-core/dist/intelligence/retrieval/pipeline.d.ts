import { buildRetrievalPlan } from './router/retrievalRouter.js';
import { listConstraints } from './retrievers/constraintRetriever.js';
import type { ContextPackage, ProjectContext, RetrievalRequest, RetrievedItem } from './types.js';
/**
 * retrieveContext() — full pipeline: analyze → trigger → plan → retrieve → rank → package.
 */
export declare function retrieveContext(workspaceRoot: string, request: RetrievalRequest): Promise<ContextPackage>;
/** retrieveDecisionContext() — decisions (+ evolution) only. */
export declare function retrieveDecisionContext(workspaceRoot: string, request: Omit<RetrievalRequest, 'source'> & {
    source?: string;
}): Promise<ContextPackage>;
/** retrieveConstraints() — constraint items (+ stale soft constraints). */
export declare function retrieveConstraintsContext(workspaceRoot: string, request?: Omit<RetrievalRequest, 'source'> & {
    source?: string;
}): Promise<{
    workspaceRoot: string;
    constraints: Awaited<ReturnType<typeof listConstraints>>;
    items: RetrievedItem[];
    markdown: string;
}>;
/** Alias matching V1 API name */
export declare const retrieveConstraintsApi: typeof retrieveConstraintsContext;
export declare function buildContextPackageFromRequest(workspaceRoot: string, request: RetrievalRequest): Promise<ContextPackage>;
export declare function rankContext(workspaceRoot: string, request: RetrievalRequest, items: RetrievedItem[]): Promise<import("./types.js").RankedRetrieval>;
/**
 * explainRetrieval() — why these items were included.
 */
export declare function explainRetrieval(workspaceRoot: string, request: RetrievalRequest): Promise<{
    workspaceRoot: string;
    project_context: ProjectContext;
    plan: ReturnType<typeof buildRetrievalPlan>;
    trigger?: ContextPackage['trigger'];
    included: Array<{
        id: string;
        type: string;
        reason: string;
        score: number;
        provenance?: RetrievedItem['provenance'];
    }>;
}>;
//# sourceMappingURL=pipeline.d.ts.map