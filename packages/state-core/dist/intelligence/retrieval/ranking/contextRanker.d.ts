/**
 * Context Ranking — ContextScore formula (V1 §8 / 优化.md 调整 3–4). Rule-first, no LLM.
 */
import type { ImpactGraphArtifact } from '../../types.js';
import type { ProjectContext, RankedRetrieval, RetrievedItem } from '../types.js';
export declare function scoreRetrievedItem(item: RetrievedItem, ctx: ProjectContext, graph?: ImpactGraphArtifact | null): number;
export declare function rankContextItems(items: RetrievedItem[], ctx: ProjectContext, graph?: ImpactGraphArtifact | null): RankedRetrieval;
//# sourceMappingURL=contextRanker.d.ts.map