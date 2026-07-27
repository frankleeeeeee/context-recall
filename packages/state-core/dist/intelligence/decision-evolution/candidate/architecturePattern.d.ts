import type { EvolutionDomain } from '../types.js';
import type { CandidateReason } from './types.js';
export interface PatternHit {
    domain: EvolutionDomain;
    label: string;
    points: number;
    matched: string[];
}
/** Detect architecture patterns from changed file paths. */
export declare function detectArchitecturePatterns(files: string[]): {
    hits: PatternHit[];
    points: number;
    reasons: CandidateReason[];
    primaryDomain?: EvolutionDomain;
};
/**
 * Dependency layer (优化.md 第三层) — +20 when core deps newly added.
 * Does NOT fire on existing project-state signals alone (avoids false positives).
 */
export declare function scoreDependencySignals(files: string[], _signals?: string[], addedCoreDeps?: string[]): {
    points: number;
    reasons: CandidateReason[];
};
/** Names of packages that match CORE_DEP_NAMES. */
export declare function listCoreDependencyNames(deps: Record<string, string> | string[]): string[];
/** Diff previous vs current deps → newly added core packages. */
export declare function detectAddedCoreDeps(previousDeps: Record<string, string> | string[] | null | undefined, currentDeps: Record<string, string> | string[] | null | undefined): string[];
//# sourceMappingURL=architecturePattern.d.ts.map