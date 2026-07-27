import { writeJsonFile } from '../dimensions/io.js';
import { detectPendingDecisionsAsync } from './decisionDetector.js';
import {
  listPendingDecisions,
  readDecisionEvolutionGraph,
  readPendingDecision,
} from './commitManager.js';
import {
  buildProjectState,
  readProjectState,
  writeProjectState,
} from './stateAnalyzer.js';
import {
  detectStateTransitions,
  persistStateTransition,
} from './transitionDetector.js';
import { decisionEvolutionGraphPath } from './paths.js';
import {
  collectTaskAffectedFiles,
  detectTaskBoundary,
  taskHasLargeDeletion,
} from './taskBoundary.js';
import { resolveSharedTaskSessionId, type TaskSessionSource } from './taskSessionManager.js';
import { detectAddedCoreDeps } from './candidate/architecturePattern.js';
import type {
  DecisionEvolutionDetectResult,
  DecisionEvolutionGraph,
  PendingDecision,
} from './types.js';
import { DECISION_EVOLUTION_GRAPH_SCHEMA } from './types.js';

export interface RunDecisionEvolutionOptions {
  sessionId?: string;
  source?: string;
  /** When true, always rewrite project-state even if fingerprint unchanged. */
  force?: boolean;
  affectedFiles?: string[];
  /** Polish pending summaries with LLM (ask_enhance) when enabled. */
  enhanceWithAi?: boolean;
  /** Finish idle task session before detect (TaskBoundaryDetector). */
  checkTaskBoundary?: boolean;
  idleMs?: number;
  aiOperationActive?: boolean;
}

/**
 * Decision Evolution Pipeline — Detect stage.
 * Change observation → task session → state transition → pending (human review).
 */
export async function runDecisionEvolutionDetect(
  workspaceRoot: string,
  opts: RunDecisionEvolutionOptions = {},
): Promise<DecisionEvolutionDetectResult> {
  let sessionId = opts.sessionId;
  if (opts.checkTaskBoundary) {
    const boundary = await detectTaskBoundary(workspaceRoot, {
      idleMs: opts.idleMs,
      aiOperationActive: opts.aiOperationActive,
    });
    if (boundary.taskId) {
      sessionId = sessionId ?? boundary.taskId;
    }
  }

  if (!sessionId) {
    const source = (opts.source as TaskSessionSource | undefined) ?? 'ide';
    sessionId = await resolveSharedTaskSessionId(workspaceRoot, source);
  }

  const previous = await readProjectState(workspaceRoot);
  const current = await buildProjectState(workspaceRoot);

  const taskFiles = opts.affectedFiles?.length
    ? opts.affectedFiles
    : await collectTaskAffectedFiles(workspaceRoot, sessionId);
  const largeDeletion = await taskHasLargeDeletion(workspaceRoot, sessionId);

  const fingerprintUnchanged =
    !opts.force && !!previous && previous.fingerprint === current.fingerprint;

  // Still run Candidate Generator when architecture-pattern files changed in the task
  // even if project-state fingerprint is stable (优化.md: Change → Candidate).
  const { detectArchitecturePatterns } = await import('./candidate/architecturePattern.js');
  const patternBoost = detectArchitecturePatterns(taskFiles).points > 0;

  if (fingerprintUnchanged && !patternBoost && !largeDeletion) {
    await writeProjectState(workspaceRoot, current);
    return {
      workspaceRoot,
      previous,
      current,
      transitions: [],
      pending: [],
      skipped: true,
      reason: 'project-state fingerprint unchanged',
    };
  }

  const transitions = detectStateTransitions(previous, current, {
    sessionId,
    affectedFiles: taskFiles.length ? taskFiles : current.source_files,
  });

  for (const t of transitions) {
    await persistStateTransition(workspaceRoot, t);
  }

  const pending = await detectPendingDecisionsAsync(transitions, {
    workspaceRoot,
    source: opts.source,
    sessionId,
    affectedFiles: taskFiles.length ? taskFiles : current.source_files,
    enhanceWithAi: opts.enhanceWithAi === true,
    largeDeletion,
    dependencySignals: current.signals,
    previousDeps: previous?.package_deps,
    addedCoreDeps: detectAddedCoreDeps(previous?.package_deps, current.package_deps),
  });

  for (const p of pending) {
    const { createReviewManager } = await import('./review/ReviewManager.js');
    await createReviewManager(workspaceRoot).enqueue(p);
  }

  // Phase 3: conflicting historical decisions → Lifecycle stale / review queue
  if (transitions.length) {
    const { markConflictingDecisionsStale } = await import('./lifecycleStaleBridge.js');
    await markConflictingDecisionsStale(workspaceRoot, transitions).catch(() => undefined);
  }

  if (pending.length || transitions.length) {
    const existing = (await readDecisionEvolutionGraph(workspaceRoot)) ?? {
      schema: DECISION_EVOLUTION_GRAPH_SCHEMA,
      updated_at: new Date().toISOString(),
      edges: [],
      pending_ids: [],
      transition_ids: [],
    };
    const graph: DecisionEvolutionGraph = {
      ...existing,
      updated_at: new Date().toISOString(),
      pending_ids: [
        ...new Set([...existing.pending_ids, ...pending.map((p) => p.id)]),
      ].slice(-128),
      transition_ids: [
        ...new Set([...existing.transition_ids, ...transitions.map((t) => t.id)]),
      ].slice(-256),
    };
    await writeJsonFile(decisionEvolutionGraphPath(workspaceRoot), graph);
    await import('../retrieval/index/evolutionIndex.js')
      .then((m) => m.rebuildEvolutionIndex(workspaceRoot))
      .catch(() => undefined);
  }

  await writeProjectState(workspaceRoot, current);

  return {
    workspaceRoot,
    previous,
    current,
    transitions,
    pending,
    skipped: false,
  };
}

/** Inspect pending decisions awaiting human review. */
export async function inspectPendingDecisions(
  workspaceRoot: string,
  status: PendingDecision['status'] | 'all' = 'waiting_review',
): Promise<{ workspaceRoot: string; count: number; pending: PendingDecision[] }> {
  const pending = await listPendingDecisions(workspaceRoot, status);
  return { workspaceRoot, count: pending.length, pending };
}

/**
 * L4 Lifecycle — review a single pending decision (or list if id omitted).
 * 优化.md: reviewDecision()
 */
export async function reviewDecision(
  workspaceRoot: string,
  pendingId?: string,
): Promise<{
  workspaceRoot: string;
  pending: PendingDecision | null;
  queue: PendingDecision[];
}> {
  const queue = await listPendingDecisions(workspaceRoot, 'waiting_review');
  if (!pendingId) {
    return { workspaceRoot, pending: queue[0] ?? null, queue };
  }
  const pending = await readPendingDecision(workspaceRoot, pendingId);
  return {
    workspaceRoot,
    pending: pending?.status === 'waiting_review' ? pending : pending,
    queue,
  };
}

/** Retrieve Decision Evolution Graph (+ optional pending overlay). */
export async function getDecisionEvolution(workspaceRoot: string): Promise<{
  workspaceRoot: string;
  graph: DecisionEvolutionGraph | null;
  pending_waiting: PendingDecision[];
  project_state: Awaited<ReturnType<typeof readProjectState>>;
}> {
  const [graph, pending_waiting, project_state] = await Promise.all([
    readDecisionEvolutionGraph(workspaceRoot),
    listPendingDecisions(workspaceRoot, 'waiting_review'),
    readProjectState(workspaceRoot),
  ]);
  return { workspaceRoot, graph, pending_waiting, project_state };
}

/** Ensure a task session exists before recording IDE/MCP changes (unified ID via TaskSessionManager). */
export async function ensureEvolutionTaskSession(
  workspaceRoot: string,
  source: TaskSessionSource | string = 'ide',
): Promise<string> {
  const src = (source as TaskSessionSource) || 'ide';
  return resolveSharedTaskSessionId(workspaceRoot, src);
}
