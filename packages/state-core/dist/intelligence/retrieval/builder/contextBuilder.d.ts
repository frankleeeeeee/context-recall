/**
 * Context Builder — format ranked items into AI-readable markdown (V1 §9). Formatter only.
 */
import type { ContextFingerprintInfo, ContextPackage, ProjectContext, RankedRetrieval, RetrievalPlan, RetrievalTriggerInfo, RetrievedItem } from '../types.js';
export declare function formatContextMarkdown(ctx: ProjectContext, items: RetrievedItem[]): string;
export declare function buildContextPackage(args: {
    source: string;
    ctx: ProjectContext;
    plan: RetrievalPlan;
    ranked: RankedRetrieval;
    budget?: number;
    trigger?: RetrievalTriggerInfo;
    fingerprint?: ContextFingerprintInfo;
}): ContextPackage;
export declare function buildSkippedContextPackage(args: {
    source: string;
    ctx: ProjectContext;
    budget?: number;
    trigger: RetrievalTriggerInfo;
    fingerprint?: ContextFingerprintInfo;
}): ContextPackage;
//# sourceMappingURL=contextBuilder.d.ts.map