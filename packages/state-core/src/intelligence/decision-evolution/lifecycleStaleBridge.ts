/**
 * When a new StateTransition conflicts with an accepted ADR, mark that ADR stale
 * and push it toward the Lifecycle review queue (V2 Phase 3 / §十一).
 */
import { readAllAdrRecords, writeAdrRecord } from '../../cil/eventStore.js';
import { domainLabel } from './fingerprint.js';
import type { StateTransitionEvent } from './types.js';
import {
  readDecisionLifecycleMeta,
  writeDecisionLifecycleMeta,
} from '../../lifecycle/store.js';
import type { DecisionLifecycleMeta } from '../../lifecycle/types.js';

function tokens(text: string): string[] {
  return text
    .toLowerCase()
    .replace(/[^\w]+/g, ' ')
    .split(/\s+/)
    .filter((t) => t.length > 2);
}

function adrConflictsWithTransition(
  title: string,
  reason: string,
  alternatives: string[],
  transition: StateTransitionEvent,
): boolean {
  const beforeLabel = domainLabel(transition.before).toLowerCase();
  const afterLabel = domainLabel(transition.after).toLowerCase();
  if (beforeLabel === afterLabel) {
    return false;
  }
  const blob = `${title} ${reason} ${alternatives.join(' ')}`.toLowerCase();
  if (beforeLabel !== 'none' && (blob.includes(beforeLabel) || tokens(beforeLabel).some((t) => blob.includes(t)))) {
    return true;
  }
  const domainHints: Record<string, RegExp> = {
    database: /database|sqlite|postgres|mysql|mongo|prisma|orm/,
    authentication: /auth|jwt|oauth|session|login|passport/,
    deployment: /deploy|docker|k8s|infra|terraform/,
    cache: /cache|redis/,
    security: /security|encrypt|tls|secret/,
    architecture: /architecture|microservice|monolith/,
  };
  const hint = domainHints[transition.domain];
  return !!hint?.test(blob) && beforeLabel !== 'none';
}

export interface StaleMarkResult {
  marked: string[];
  transition_ids: string[];
}

/**
 * Mark conflicting historical decisions stale so Lifecycle review queue picks them up.
 */
export async function markConflictingDecisionsStale(
  workspaceRoot: string,
  transitions: StateTransitionEvent[],
): Promise<StaleMarkResult> {
  if (!transitions.length) {
    return { marked: [], transition_ids: [] };
  }

  const adrs = await readAllAdrRecords(workspaceRoot).catch(() => []);
  const marked: string[] = [];
  const transition_ids: string[] = [];

  for (const t of transitions) {
    transition_ids.push(t.id);
    for (const adr of adrs) {
      if (adr.status === 'superseded' || adr.status === 'deprecated') {
        continue;
      }
      if (!adrConflictsWithTransition(adr.title, adr.reason, adr.alternatives ?? [], t)) {
        continue;
      }
      if (adr.freshness === 'stale' && marked.includes(adr.id)) {
        continue;
      }

      adr.freshness = 'stale';
      await writeAdrRecord(workspaceRoot, adr);

      const existing =
        (await readDecisionLifecycleMeta(workspaceRoot, adr.id).catch(() => null)) ??
        ({} as DecisionLifecycleMeta);
      const note = `Superseded by state transition ${t.domain}: ${domainLabel(t.before)} → ${domainLabel(t.after)} (${t.id})`;
      const nextMeta: DecisionLifecycleMeta = {
        ...existing,
        verification_evidence: [note, ...(existing.verification_evidence ?? [])].slice(0, 8),
        // Force re-verify window: clear verified_at so freshness engine treats as aged
        verified_at: existing.verified_at ?? adr.last_verified,
        expire_after_days: 1,
      };
      await writeDecisionLifecycleMeta(workspaceRoot, adr.id, nextMeta);
      if (!marked.includes(adr.id)) {
        marked.push(adr.id);
      }
    }
  }

  if (marked.length) {
    try {
      const { computeKnowledgeLifecycle } = await import('../../lifecycle/engine.js');
      await computeKnowledgeLifecycle(workspaceRoot);
    } catch {
      /* best-effort — index rebuild may need full CIL sync */
    }
    // Lifecycle Update → refresh retrieval indexes (优化.md §12)
    await import('../retrieval/index/rebuildIndexes.js')
      .then((m) => m.rebuildAllRetrievalIndexes(workspaceRoot))
      .catch(() => undefined);
  }

  return { marked, transition_ids };
}

/** Find prior ADR id most likely superseded by this pending transition (for evolution edge). */
export async function findSupersededDecisionId(
  workspaceRoot: string,
  domain: string,
  beforeLabel: string,
): Promise<string | undefined> {
  const adrs = await readAllAdrRecords(workspaceRoot).catch(() => []);
  const needle = beforeLabel.toLowerCase();
  if (!needle || needle === 'none') {
    return undefined;
  }
  for (const adr of adrs) {
    if (adr.status === 'superseded' || adr.status === 'deprecated') {
      continue;
    }
    const blob = `${adr.title} ${adr.reason}`.toLowerCase();
    if (blob.includes(needle) || blob.includes(domain.toLowerCase())) {
      return adr.id;
    }
  }
  return undefined;
}
