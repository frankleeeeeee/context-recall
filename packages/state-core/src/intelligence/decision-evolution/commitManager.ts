import * as fs from 'node:fs/promises';
import * as path from 'node:path';
import { writeAdrRecord, readAllAdrRecords, persistCilIndex, readCognitiveEventIndex } from '../../cil/eventStore.js';
import { ADR_RECORD_SCHEMA, type AdrRecord } from '../../cil/types.js';
import { persistDecisionGraph } from '../../cil/decisionGraph.js';
import { appendDecisionLogEntry } from '../systems/decisionLog.js';
import { adrPath } from '../../cil/paths.js';
import { readJsonFile, writeJsonFile } from '../dimensions/io.js';
import { domainLabel } from './fingerprint.js';
import { scoreDecisionSeverity } from './severity/severityEngine.js';
import { DECISION_CANDIDATE_SCHEMA, type CandidateScoreBreakdown } from './candidate/types.js';
import {
  decisionEvolutionGraphPath,
  pendingDecisionPath,
  pendingDecisionsDir,
} from './paths.js';
import type {
  DecisionCommitInput,
  DecisionCommitResult,
  DecisionEvolutionGraph,
  PendingDecision,
} from './types.js';
import { DECISION_EVOLUTION_GRAPH_SCHEMA, PENDING_DECISION_SCHEMA } from './types.js';

export async function writePendingDecision(
  workspaceRoot: string,
  pending: PendingDecision,
): Promise<void> {
  await writeJsonFile(pendingDecisionPath(workspaceRoot, pending.id), pending);
}

export async function readPendingDecision(
  workspaceRoot: string,
  id: string,
): Promise<PendingDecision | null> {
  const raw = await readJsonFile<PendingDecision>(pendingDecisionPath(workspaceRoot, id));
  if (raw?.schema === PENDING_DECISION_SCHEMA && raw.id === id) {
    return normalizePending(raw);
  }
  return null;
}

function normalizePending(raw: PendingDecision): PendingDecision {
  // Spec aliases: pending ↔ waiting_review, accepted ↔ committed
  let status = raw.status;
  if (status === 'pending') {
    status = 'waiting_review';
  }
  if (status === 'accepted') {
    status = 'committed';
  }
  if (!raw.severity) {
    const beforeLabel = domainLabel(raw.before);
    const afterLabel = domainLabel(raw.after);
    const breakdown: CandidateScoreBreakdown = raw.candidate_breakdown
      ? {
          state_transition: raw.candidate_breakdown.state_transition ?? 0,
          architecture_pattern: raw.candidate_breakdown.architecture_pattern ?? 0,
          dependency: raw.candidate_breakdown.dependency ?? 0,
          impact: raw.candidate_breakdown.impact ?? 0,
          historical_conflict: raw.candidate_breakdown.historical_conflict ?? 0,
          raw_total: raw.candidate_breakdown.raw_total ?? raw.score ?? 0,
          total: raw.candidate_breakdown.total ?? raw.score ?? 50,
        }
      : {
          state_transition: 0,
          architecture_pattern: 0,
          dependency: 0,
          impact: 0,
          historical_conflict: 0,
          raw_total: raw.score ?? 0,
          total: raw.score ?? 50,
        };
    const legacyCandidate = {
      schema: DECISION_CANDIDATE_SCHEMA,
      id: raw.candidate_id ?? `legacy_${raw.id}`,
      domain: raw.domain,
      transition_label: `${beforeLabel} → ${afterLabel}`,
      before: raw.before,
      after: raw.after,
      affectedFiles: raw.affectedFiles ?? [],
      transition_id: raw.transition_id,
      sessionId: raw.sessionId,
      candidate_score: raw.score ?? 50,
      tier: 'candidate' as const,
      breakdown,
      reasons: [],
      confidence: raw.confidence ?? 0.5,
      created_at: raw.created_at,
    };
    const severity = scoreDecisionSeverity({ candidate: legacyCandidate }).severity;
    return { ...raw, status, severity };
  }
  return status === raw.status ? raw : { ...raw, status };
}

export async function listPendingDecisions(
  workspaceRoot: string,
  status: PendingDecision['status'] | 'all' = 'waiting_review',
): Promise<PendingDecision[]> {
  const matchStatus = (s: PendingDecision['status']): boolean => {
    if (status === 'all') {
      return true;
    }
    if (status === 'waiting_review' || status === 'pending') {
      return s === 'waiting_review' || s === 'pending';
    }
    if (status === 'committed' || status === 'accepted') {
      return s === 'committed' || s === 'accepted';
    }
    return s === status;
  };
  try {
    const dir = pendingDecisionsDir(workspaceRoot);
    const files = await fs.readdir(dir);
    const out: PendingDecision[] = [];
    for (const f of files) {
      if (!f.endsWith('.json')) {
        continue;
      }
      const raw = await readJsonFile<PendingDecision>(path.join(dir, f));
      if (raw?.schema !== PENDING_DECISION_SCHEMA) {
        continue;
      }
      const normalized = normalizePending(raw);
      if (!matchStatus(normalized.status)) {
        continue;
      }
      out.push(normalized);
    }
    return out.sort((a, b) => {
      const sev =
        (b.severity === 'CRITICAL' ? 4 : b.severity === 'HIGH' ? 3 : b.severity === 'NORMAL' ? 2 : 1) -
        (a.severity === 'CRITICAL' ? 4 : a.severity === 'HIGH' ? 3 : a.severity === 'NORMAL' ? 2 : 1);
      if (sev !== 0) {
        return sev;
      }
      return b.created_at.localeCompare(a.created_at);
    });
  } catch {
    return [];
  }
}

export async function readDecisionEvolutionGraph(
  workspaceRoot: string,
): Promise<DecisionEvolutionGraph | null> {
  const raw = await readJsonFile<DecisionEvolutionGraph>(decisionEvolutionGraphPath(workspaceRoot));
  if (raw?.schema === DECISION_EVOLUTION_GRAPH_SCHEMA) {
    return raw;
  }
  return null;
}

async function upsertEvolutionGraph(
  workspaceRoot: string,
  patch: {
    edge?: DecisionEvolutionGraph['edges'][number];
    pending_id?: string;
    transition_id?: string;
    remove_pending_id?: string;
  },
): Promise<DecisionEvolutionGraph> {
  const existing = (await readDecisionEvolutionGraph(workspaceRoot)) ?? {
    schema: DECISION_EVOLUTION_GRAPH_SCHEMA,
    updated_at: new Date().toISOString(),
    edges: [],
    pending_ids: [],
    transition_ids: [],
  };

  const edges = patch.edge
    ? [...existing.edges.filter((e) => e.to_decision_id !== patch.edge!.to_decision_id), patch.edge]
    : existing.edges;

  let pending_ids = [...existing.pending_ids];
  if (patch.pending_id && !pending_ids.includes(patch.pending_id)) {
    pending_ids.push(patch.pending_id);
  }
  if (patch.remove_pending_id) {
    pending_ids = pending_ids.filter((id) => id !== patch.remove_pending_id);
  }

  const transition_ids = [...existing.transition_ids];
  if (patch.transition_id && !transition_ids.includes(patch.transition_id)) {
    transition_ids.push(patch.transition_id);
  }

  const graph: DecisionEvolutionGraph = {
    schema: DECISION_EVOLUTION_GRAPH_SCHEMA,
    updated_at: new Date().toISOString(),
    edges: edges.slice(-256),
    pending_ids: pending_ids.slice(-128),
    transition_ids: transition_ids.slice(-256),
  };
  await writeJsonFile(decisionEvolutionGraphPath(workspaceRoot), graph);
  return graph;
}

/** Ignore a pending decision (human chose not to commit). */
export async function ignorePendingDecision(
  workspaceRoot: string,
  pendingId: string,
): Promise<PendingDecision | null> {
  const pending = await readPendingDecision(workspaceRoot, pendingId);
  if (!pending || (pending.status !== 'waiting_review' && pending.status !== 'pending')) {
    return null;
  }
  const next: PendingDecision = {
    ...pending,
    status: 'ignored',
    updated_at: new Date().toISOString(),
  };
  await writePendingDecision(workspaceRoot, next);
  await upsertEvolutionGraph(workspaceRoot, { remove_pending_id: pendingId });
  return next;
}

/**
 * Human-confirmed Decision Commit — like a git commit for "why state changed".
 * Never auto-commits from MCP/agent without explicit call after user confirmation.
 */
export async function commitPendingDecision(
  workspaceRoot: string,
  input: DecisionCommitInput,
): Promise<DecisionCommitResult> {
  const pending = await readPendingDecision(workspaceRoot, input.pending_id);
  if (!pending) {
    throw new Error(`Pending decision not found: ${input.pending_id}`);
  }
  if (
    pending.status !== 'waiting_review' &&
    pending.status !== 'pending' &&
    pending.status !== 'edited'
  ) {
    throw new Error(`Pending decision ${input.pending_id} is ${pending.status}, not reviewable`);
  }

  const decisionText = (input.decision ?? pending.generatedSummary.decision).trim();
  const why = (input.why ?? pending.generatedSummary.possibleWhy).trim();
  const alternatives = input.alternatives ?? pending.generatedSummary.alternatives;
  const tradeoffs = input.tradeoffs ?? pending.generatedSummary.tradeoffs;
  const impact = input.impact ?? pending.generatedSummary.impact;
  const confidence = Math.max(
    0,
    Math.min(0.99, typeof pending.confidence === 'number' ? pending.confidence : 0.5),
  );
  const decisionId = `ADR-EVO-${Date.now().toString(36).toUpperCase()}`;
  const now = new Date().toISOString();

  const evidenceItems = (pending.evidence?.evidence ?? []).map((e) => ({
    type: e.type,
    reason: e.reason || e.detail || '',
  }));

  const adr: AdrRecord = {
    schema: ADR_RECORD_SCHEMA,
    id: decisionId,
    title: decisionText.slice(0, 120),
    status: 'accepted',
    date: now.slice(0, 10),
    reason: why,
    alternatives,
    risk: pending.score >= 80 ? 'high' : pending.score >= 60 ? 'medium' : 'low',
    related_events: [pending.transition_id],
    edges: [pending.transition_id],
    freshness: 'fresh',
    last_verified: now,
    tradeoffs,
    impact,
    confidence,
    evidence: evidenceItems.length ? evidenceItems : undefined,
    state_transition: {
      domain: pending.domain,
      before: domainLabel(pending.before),
      after: domainLabel(pending.after),
    },
    provenance: {
      source: input.source ?? pending.source ?? 'manual',
      session: pending.sessionId,
      transition_id: pending.transition_id,
      pending_id: pending.id,
      candidate_id: pending.candidate_id,
    },
  };

  await writeAdrRecord(workspaceRoot, adr);

  const index = await readCognitiveEventIndex(workspaceRoot);
  const eventIds = index?.event_ids ?? [];
  const adrIds = [...(index?.adr_ids ?? []), decisionId];
  await persistCilIndex(workspaceRoot, eventIds, adrIds);

  const allAdrs = await readAllAdrRecords(workspaceRoot);
  await persistDecisionGraph(workspaceRoot, allAdrs).catch(() => undefined);

  await appendDecisionLogEntry(workspaceRoot, {
    decision_id: decisionId,
    title: adr.title,
    context: `Decision Evolution commit from ${pending.id}`,
    alternatives,
    selected: decisionText,
    reason: why,
    tradeoffs,
    impact_scope: impact,
    linked_intent: 'project',
    reversibility: 'unknown',
    timestamp: now,
  });

  const nextPending: PendingDecision = {
    ...pending,
    status: 'committed',
    updated_at: now,
    committed_decision_id: decisionId,
    generatedSummary: {
      decision: decisionText,
      possibleWhy: why,
      alternatives,
      tradeoffs,
      impact,
    },
  };
  await writePendingDecision(workspaceRoot, nextPending);

  const fromState = domainLabel(pending.before);
  const toState = domainLabel(pending.after);
  const { findSupersededDecisionId } = await import('./lifecycleStaleBridge.js');
  const from_decision_id = await findSupersededDecisionId(
    workspaceRoot,
    pending.domain,
    fromState,
  ).catch(() => undefined);

  await upsertEvolutionGraph(workspaceRoot, {
    edge: {
      from_decision_id,
      to_decision_id: decisionId,
      transition_id: pending.transition_id,
      domain: pending.domain,
      from: fromState,
      to: toState,
      from_state: fromState,
      to_state: toState,
      at: now,
    },
    remove_pending_id: pending.id,
    transition_id: pending.transition_id,
  });

  // Retrieval Intelligence: refresh all indexes after Accept (闭环)
  await import('../retrieval/index/rebuildIndexes.js')
    .then((m) => m.rebuildAllRetrievalIndexes(workspaceRoot))
    .catch(() => undefined);

  return {
    workspaceRoot,
    pending_id: pending.id,
    decision_id: decisionId,
    adr_path: adrPath(workspaceRoot, decisionId),
    status: 'committed',
    confidence,
  };
}

/** CLI audit: mark older ADR superseded by newer (优化.md 合并决策). */
export async function mergeSupersededDecisions(
  workspaceRoot: string,
  oldId: string,
  newId: string,
): Promise<{ old_id: string; new_id: string }> {
  const adrs = await readAllAdrRecords(workspaceRoot);
  const older = adrs.find((a) => a.id === oldId);
  const newer = adrs.find((a) => a.id === newId);
  if (!older || !newer) {
    throw new Error('Both ADR ids must exist under .contora/decisions/');
  }
  older.status = 'superseded';
  older.superseded_by = newId;
  if (!older.edges.includes(newId)) {
    older.edges = [...older.edges, newId];
  }
  if (!newer.edges.includes(oldId)) {
    newer.edges = [...newer.edges, oldId];
  }
  await writeAdrRecord(workspaceRoot, older);
  await writeAdrRecord(workspaceRoot, newer);
  await persistDecisionGraph(workspaceRoot, await readAllAdrRecords(workspaceRoot)).catch(
    () => undefined,
  );
  return { old_id: oldId, new_id: newId };
}
