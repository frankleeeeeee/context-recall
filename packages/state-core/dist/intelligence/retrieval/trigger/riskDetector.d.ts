/**
 * Risk detector — high-risk domains and intent signals for retrieval trigger (优化.md 调整 1).
 */
import type { ProjectContext, RetrievalIntent } from '../types.js';
export declare function detectHighRiskDomains(domains: string[]): string[];
export declare function isHighRiskContext(ctx: ProjectContext): boolean;
export declare function isActionIntent(intent: RetrievalIntent): boolean;
export declare function isLowSignalIntent(intent: RetrievalIntent): boolean;
//# sourceMappingURL=riskDetector.d.ts.map