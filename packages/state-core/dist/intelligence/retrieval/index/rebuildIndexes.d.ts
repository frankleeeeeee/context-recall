import type { DecisionIndexArtifact, EntityIndexArtifact, EvolutionIndexArtifact } from '../types.js';
export declare function rebuildAllRetrievalIndexes(workspaceRoot: string): Promise<{
    decision: DecisionIndexArtifact;
    entity: EntityIndexArtifact;
    evolution: EvolutionIndexArtifact;
}>;
//# sourceMappingURL=rebuildIndexes.d.ts.map