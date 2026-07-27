/**
 * Dependency affinity — module/graph match beyond semantic keywords (优化.md 调整 3).
 */
import type { ImpactGraphArtifact } from '../../types.js';
import type { ProjectContext, RetrievedItem } from '../types.js';
import { SCORE_WEIGHTS } from './scoring.js';

function moduleTokens(value: string): string[] {
  return value
    .replace(/\\/g, '/')
    .toLowerCase()
    .split(/[/:@._-]+/)
    .filter((t) => t.length > 2);
}

function collectItemModules(item: RetrievedItem): Set<string> {
  const mods = new Set<string>();
  for (const token of moduleTokens(`${item.title} ${item.body} ${item.domain ?? ''}`)) {
    mods.add(token);
  }
  const st = item.meta?.state_transition as
    | { before?: string; after?: string }
    | undefined;
  if (st?.before) {
    for (const t of moduleTokens(st.before)) {
      mods.add(t);
    }
  }
  if (st?.after) {
    for (const t of moduleTokens(st.after)) {
      mods.add(t);
    }
  }
  const evidence = item.meta?.evidence as { paths?: string[] } | undefined;
  for (const p of evidence?.paths ?? []) {
    for (const t of moduleTokens(p)) {
      mods.add(t);
    }
  }
  return mods;
}

export function dependencyAffinityPoints(
  item: RetrievedItem,
  ctx: ProjectContext,
  graph?: ImpactGraphArtifact | null,
): number {
  if (!ctx.modules.length) {
    return 0;
  }

  const ctxMods = new Set(ctx.modules.map((m) => m.toLowerCase()));
  const itemMods = collectItemModules(item);
  let hits = 0;

  for (const mod of ctxMods) {
    if (itemMods.has(mod)) {
      hits += 1;
      continue;
    }
    for (const im of itemMods) {
      if (im.includes(mod) || mod.includes(im)) {
        hits += 1;
        break;
      }
    }
  }

  let score = Math.min(
    SCORE_WEIGHTS.dependency_affinity_cap,
    hits * SCORE_WEIGHTS.dependency_affinity_per_hit,
  );

  if (graph?.entries?.length) {
    for (const entry of graph.entries) {
      const sourceHit = ctx.modules.some(
        (m) =>
          entry.source_entity.toLowerCase().includes(m.toLowerCase()) ||
          m.toLowerCase().includes(entry.source_entity.toLowerCase()),
      );
      if (!sourceHit) {
        continue;
      }
      const blob = `${item.title} ${item.body}`.toLowerCase();
      const graphHit = entry.impacted_nodes.some(
        (n) =>
          blob.includes(n.module.toLowerCase()) ||
          ctx.modules.some((m) => n.module.toLowerCase().includes(m.toLowerCase())),
      );
      if (graphHit) {
        score += SCORE_WEIGHTS.dependency_graph_boost;
        break;
      }
    }
  }

  return Math.min(SCORE_WEIGHTS.dependency_affinity_cap, score);
}
