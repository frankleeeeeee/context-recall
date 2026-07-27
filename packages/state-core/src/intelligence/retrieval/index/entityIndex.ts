/**
 * Entity index — maps entity tokens → decision ids (优化.md §11 Persistence / §12 Index).
 */
import { readAllAdrRecords } from '../../../cil/eventStore.js';
import { readJsonFile, writeJsonFile } from '../../dimensions/io.js';
import { entityIndexPath } from '../paths.js';
import type { EntityIndexArtifact } from '../types.js';

function tokensFrom(text: string): string[] {
  return text
    .toLowerCase()
    .replace(/[^\w]+/g, ' ')
    .split(/\s+/)
    .filter((t) => t.length > 2 && t.length < 40)
    .slice(0, 24);
}

export async function readEntityIndex(
  workspaceRoot: string,
): Promise<EntityIndexArtifact | null> {
  const raw = await readJsonFile<EntityIndexArtifact>(entityIndexPath(workspaceRoot));
  if (raw?.schema === 'retrieval_entity_index.v1') {
    return raw;
  }
  return null;
}

export async function rebuildEntityIndex(workspaceRoot: string): Promise<EntityIndexArtifact> {
  const adrs = await readAllAdrRecords(workspaceRoot).catch(() => []);
  const by_entity: Record<string, string[]> = {};

  for (const adr of adrs) {
    if (adr.status === 'superseded' || adr.status === 'deprecated') {
      continue;
    }
    const toks = tokensFrom(`${adr.title} ${adr.reason}`);
    for (const t of toks) {
      const list = by_entity[t] ?? [];
      if (!list.includes(adr.id)) {
        list.push(adr.id);
      }
      by_entity[t] = list.slice(-24);
    }
  }

  const artifact: EntityIndexArtifact = {
    schema: 'retrieval_entity_index.v1',
    updated_at: new Date().toISOString(),
    by_entity,
  };
  await writeJsonFile(entityIndexPath(workspaceRoot), artifact);
  return artifact;
}

export async function ensureEntityIndex(workspaceRoot: string): Promise<EntityIndexArtifact> {
  const existing = await readEntityIndex(workspaceRoot);
  if (existing) {
    return existing;
  }
  return rebuildEntityIndex(workspaceRoot);
}
