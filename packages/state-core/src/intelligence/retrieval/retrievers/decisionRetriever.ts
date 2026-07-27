/**
 * Decision Retriever — .contora/decisions/ ADRs filtered by domain/entity (V1 §7.1).
 * Uses decision-index + entity-index to avoid blind full scans when possible.
 */
import { readAllAdrRecords } from '../../../cil/eventStore.js';
import type { ProjectContext, RetrievedItem } from '../types.js';
import { readDecisionIndex, ensureDecisionIndex } from '../index/decisionIndex.js';
import { ensureEntityIndex, readEntityIndex } from '../index/entityIndex.js';

function blobOf(adr: {
  title: string;
  reason: string;
  alternatives?: string[];
  state_transition?: { domain?: string; before?: string; after?: string };
}): string {
  return `${adr.title} ${adr.reason} ${(adr.alternatives ?? []).join(' ')} ${
    adr.state_transition?.domain ?? ''
  } ${adr.state_transition?.before ?? ''} ${adr.state_transition?.after ?? ''}`.toLowerCase();
}

export async function retrieveDecisions(
  workspaceRoot: string,
  ctx: ProjectContext,
): Promise<RetrievedItem[]> {
  await Promise.all([
    ensureDecisionIndex(workspaceRoot).catch(() => undefined),
    ensureEntityIndex(workspaceRoot).catch(() => undefined),
  ]);
  const [index, entityIndex] = await Promise.all([
    readDecisionIndex(workspaceRoot),
    readEntityIndex(workspaceRoot),
  ]);
  const adrs = await readAllAdrRecords(workspaceRoot).catch(() => []);
  const byId = new Map(adrs.map((a) => [a.id, a]));
  const active = adrs.filter(
    (a) => a.status === 'accepted' || a.status === 'implemented' || a.status === 'proposed',
  );

  const candidateIds = new Set<string>();
  for (const d of ctx.domains) {
    for (const id of index?.by_domain?.[d] ?? []) {
      candidateIds.add(id);
    }
  }
  for (const e of ctx.entities) {
    for (const id of entityIndex?.by_entity?.[e] ?? []) {
      candidateIds.add(id);
    }
  }

  const pool =
    candidateIds.size > 0
      ? ([...candidateIds].map((id) => byId.get(id)).filter(Boolean) as typeof active)
      : active;

  const items: RetrievedItem[] = [];
  for (const adr of pool) {
    if (adr.status === 'superseded' || adr.status === 'deprecated') {
      continue;
    }
    const blob = blobOf(adr);
    const domainHit =
      candidateIds.has(adr.id) ||
      ctx.domains.some((d) => blob.includes(d) || adr.state_transition?.domain === d);
    const entityHit = ctx.entities.some((e) => e.length > 2 && blob.includes(e));
    const moduleHit = ctx.modules.some((m) => blob.includes(m.toLowerCase()));

    if (!domainHit && !entityHit && !moduleHit && ctx.domains.length > 0) {
      if (!(ctx.risk === 'high' && (adr.confidence ?? 0) >= 0.8)) {
        continue;
      }
    }

    const stale = adr.freshness === 'stale' || adr.freshness === 'unknown';
    const why = domainHit
      ? `domain/index match (${ctx.domains.join(',') || 'core'})`
      : entityHit
        ? 'entity-index match'
        : moduleHit
          ? 'module match'
          : 'high-confidence core decision';

    items.push({
      id: adr.id,
      type: 'decision',
      title: adr.title,
      body: adr.reason,
      domain: adr.state_transition?.domain,
      confidence: adr.confidence ?? (adr.risk === 'high' ? 0.85 : adr.risk === 'medium' ? 0.7 : 0.55),
      importance: adr.risk === 'high' ? 30 : adr.risk === 'medium' ? 15 : 5,
      freshness: adr.freshness,
      stale,
      at: adr.last_verified ?? adr.date,
      why_included: why,
      provenance: {
        source_kind: 'adr',
        decision_id: adr.id,
        file: `.contora/decisions/${adr.id}.json`,
      },
      meta: {
        state_transition: adr.state_transition,
        evidence: adr.evidence,
      },
    });
  }

  return items.slice(0, 24);
}
