/**
 * Rebuild all retrieval indexes (Decision Commit / Evolution / Lifecycle triggers).
 */
import { rebuildDecisionIndex } from './decisionIndex.js';
import { rebuildEntityIndex } from './entityIndex.js';
import { rebuildEvolutionIndex } from './evolutionIndex.js';
import type {
  DecisionIndexArtifact,
  EntityIndexArtifact,
  EvolutionIndexArtifact,
} from '../types.js';

export async function rebuildAllRetrievalIndexes(workspaceRoot: string): Promise<{
  decision: DecisionIndexArtifact;
  entity: EntityIndexArtifact;
  evolution: EvolutionIndexArtifact;
}> {
  const [decision, entity, evolution] = await Promise.all([
    rebuildDecisionIndex(workspaceRoot),
    rebuildEntityIndex(workspaceRoot),
    rebuildEvolutionIndex(workspaceRoot),
  ]);
  return { decision, entity, evolution };
}
