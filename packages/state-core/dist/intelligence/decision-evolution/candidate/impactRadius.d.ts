import type { CandidateReason } from './types.js';
import type { ImpactGraphArtifact } from '../../types.js';
/**
 * Impact Radius (优化.md 第四层):
 * ImpactScore = log(changed_files) * 10
 * Cap around +30 for very large blasts (doc example).
 */
export declare function scoreImpactRadius(changedFiles: string[], affectedModuleCount?: number): {
    points: number;
    reasons: CandidateReason[];
    moduleEstimate: number;
};
/** Blast radius points for severity engine (affected modules → up to 30 per 优化.md). */
export declare function blastRadiusPoints(moduleCount: number): number;
/** Resolve impacted module count from Impact Graph + changed files (优化.md Impact Graph). */
export declare function resolveImpactModuleHint(impactGraph: ImpactGraphArtifact | null, files: string[], domain: string): number;
/** Async helper — reads graph then resolves module hint. */
export declare function resolveImpactModuleCount(workspaceRoot: string, files: string[], domain: string): Promise<number>;
//# sourceMappingURL=impactRadius.d.ts.map