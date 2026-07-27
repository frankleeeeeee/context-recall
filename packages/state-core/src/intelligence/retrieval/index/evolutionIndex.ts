/**
 * Evolution index — domain → from/to edges (优化.md §11 / §12).
 */
import { readDecisionEvolutionGraph } from '../../decision-evolution/commitManager.js';
import { readJsonFile, writeJsonFile } from '../../dimensions/io.js';
import { evolutionIndexPath } from '../paths.js';
import type { EvolutionIndexArtifact } from '../types.js';

export async function readEvolutionIndex(
  workspaceRoot: string,
): Promise<EvolutionIndexArtifact | null> {
  const raw = await readJsonFile<EvolutionIndexArtifact>(evolutionIndexPath(workspaceRoot));
  if (raw?.schema === 'retrieval_evolution_index.v1') {
    return raw;
  }
  return null;
}

export async function rebuildEvolutionIndex(
  workspaceRoot: string,
): Promise<EvolutionIndexArtifact> {
  const graph = await readDecisionEvolutionGraph(workspaceRoot);
  const by_domain: EvolutionIndexArtifact['by_domain'] = {};

  for (const edge of graph?.edges ?? []) {
    const domain = edge.domain || 'other';
    const list = by_domain[domain] ?? [];
    list.push({
      from: edge.from ?? edge.from_state ?? '?',
      to: edge.to ?? edge.to_state ?? '?',
      to_decision_id: edge.to_decision_id,
      at: edge.at,
    });
    by_domain[domain] = list.slice(-48);
  }

  const artifact: EvolutionIndexArtifact = {
    schema: 'retrieval_evolution_index.v1',
    updated_at: new Date().toISOString(),
    by_domain,
    edge_count: graph?.edges?.length ?? 0,
  };
  await writeJsonFile(evolutionIndexPath(workspaceRoot), artifact);
  return artifact;
}

export async function ensureEvolutionIndex(
  workspaceRoot: string,
): Promise<EvolutionIndexArtifact> {
  const existing = await readEvolutionIndex(workspaceRoot);
  if (existing) {
    return existing;
  }
  return rebuildEvolutionIndex(workspaceRoot);
}
