import type { DomainStateValue, EvolutionDomain, ProjectStateSnapshot } from './types.js';
/** Build architectural project-state snapshot from workspace signals (no LLM). */
export declare function buildProjectState(workspaceRoot: string): Promise<ProjectStateSnapshot>;
export declare function readProjectState(workspaceRoot: string): Promise<ProjectStateSnapshot | null>;
export declare function writeProjectState(workspaceRoot: string, state: ProjectStateSnapshot): Promise<void>;
/** Domain value as stable comparable string. */
export declare function domainKey(domain: EvolutionDomain, value: DomainStateValue | undefined): string;
//# sourceMappingURL=stateAnalyzer.d.ts.map