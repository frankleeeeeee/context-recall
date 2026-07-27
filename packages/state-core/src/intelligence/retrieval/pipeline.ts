/**
 * Retrieval Pipeline — Context Intelligence delivery (V1 / 优化.md).
 * Decision Evolution produces intelligence; Retrieval delivers it before AI work.
 */
import { analyzeProjectContext } from './context/contextAnalyzer.js';
import { buildRetrievalPlan } from './router/retrievalRouter.js';
import { planForMode, resolveModeBudget } from './router/retrievalPlan.js';
import { retrieveDecisions } from './retrievers/decisionRetriever.js';
import { retrieveEvolutionItems } from './retrievers/evolutionRetriever.js';
import { retrieveConstraints, listConstraints } from './retrievers/constraintRetriever.js';
import { retrieveStateItems } from './retrievers/stateRetriever.js';
import { retrieveActivityItems } from './retrievers/activityRetriever.js';
import { rankContextItems } from './ranking/contextRanker.js';
import { buildContextPackage, buildSkippedContextPackage } from './builder/contextBuilder.js';
import { DEFAULT_CONTEXT_BUDGET } from './builder/budgetManager.js';
import { writeJsonFile } from '../dimensions/io.js';
import { retrievalLogDir } from './paths.js';
import { readCachedPackage, writeCachedPackage } from './cache/contextCache.js';
import { buildContextFingerprint, fingerprintHash } from './cache/contextFingerprint.js';
import { evaluateRetrievalTrigger } from './trigger/retrievalTrigger.js';
import { readImpactGraph } from '../dimensions/impactGraph.js';
import * as path from 'node:path';
import type {
  ContextPackage,
  ProjectContext,
  RetrievalRequest,
  RetrievedItem,
  RetrievalSourceName,
} from './types.js';

function makeRequestId(): string {
  return `ret_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 5)}`;
}

async function gatherByPlan(
  workspaceRoot: string,
  ctx: ProjectContext,
  sources: RetrievalSourceName[],
): Promise<RetrievedItem[]> {
  const out: RetrievedItem[] = [];
  for (const src of sources) {
    if (src === 'decision') {
      out.push(...(await retrieveDecisions(workspaceRoot, ctx)));
    } else if (src === 'evolution') {
      out.push(...(await retrieveEvolutionItems(workspaceRoot, ctx)));
    } else if (src === 'constraint') {
      out.push(...(await retrieveConstraints(workspaceRoot, ctx)));
    } else if (src === 'state') {
      out.push(...(await retrieveStateItems(workspaceRoot, ctx)));
    } else if (src === 'activity') {
      out.push(...(await retrieveActivityItems(workspaceRoot, ctx)));
    }
  }
  const seen = new Set<string>();
  return out.filter((i) => {
    if (seen.has(i.id)) {
      return false;
    }
    seen.add(i.id);
    return true;
  });
}

async function logPackage(workspaceRoot: string, pkg: ContextPackage): Promise<void> {
  try {
    await writeJsonFile(path.join(retrievalLogDir(workspaceRoot), `${pkg.id}.json`), {
      id: pkg.id,
      created_at: pkg.created_at,
      source: pkg.source,
      mode: pkg.project_context.signals.find((s) => s.startsWith('mode:'))?.slice(5),
      domains: pkg.project_context.domains,
      item_ids: pkg.items.map((i) => i.id),
      budget: pkg.budget,
      trigger: pkg.trigger,
      fingerprint: pkg.fingerprint,
      explain: pkg.explain.slice(0, 24),
    });
  } catch {
    /* best-effort */
  }
}

/**
 * retrieveContext() — full pipeline: analyze → trigger → plan → retrieve → rank → package.
 */
export async function retrieveContext(
  workspaceRoot: string,
  request: RetrievalRequest,
): Promise<ContextPackage> {
  const mode = request.mode ?? 'context';
  const req: RetrievalRequest = {
    ...request,
    id: request.id ?? makeRequestId(),
    source: request.source || 'manual',
    mode,
    budget: resolveModeBudget(mode, request.budget),
  };

  const cached = await readCachedPackage(workspaceRoot, req);
  if (cached) {
    return cached;
  }

  const ctx = analyzeProjectContext(req);
  const trigger = evaluateRetrievalTrigger(ctx, req);
  const fpRaw = await buildContextFingerprint(workspaceRoot, req);
  const fingerprint = { ...fpRaw, hash: fingerprintHash(fpRaw) };

  if (!trigger.need_retrieval) {
    const pkg = buildSkippedContextPackage({
      source: String(req.source),
      ctx,
      budget: req.budget,
      trigger,
      fingerprint,
    });
    await logPackage(workspaceRoot, pkg);
    return pkg;
  }

  const modePlan = planForMode(mode, ctx);
  const plan = modePlan ?? buildRetrievalPlan(ctx);
  const impactGraph = await readImpactGraph(workspaceRoot).catch(() => null);
  const raw = await gatherByPlan(workspaceRoot, ctx, plan.sources);
  const ranked = rankContextItems(raw, ctx, impactGraph);
  const pkg = buildContextPackage({
    source: String(req.source),
    ctx,
    plan,
    ranked,
    budget: req.budget,
    trigger,
    fingerprint,
  });

  await logPackage(workspaceRoot, pkg);
  await writeCachedPackage(workspaceRoot, req, pkg);
  return pkg;
}

/** retrieveDecisionContext() — decisions (+ evolution) only. */
export async function retrieveDecisionContext(
  workspaceRoot: string,
  request: Omit<RetrievalRequest, 'source'> & { source?: string },
): Promise<ContextPackage> {
  return retrieveContext(workspaceRoot, {
    ...request,
    source: request.source ?? 'manual',
    mode: request.mode ?? 'context',
    intent: request.intent ?? 'review',
    taskContext: {
      ...request.taskContext,
      text: request.taskContext?.text ?? 'decision context',
    },
  }).then(async (pkg) => {
    if (!pkg.items.some((i) => i.type === 'decision')) {
      const ctx = pkg.project_context;
      const impactGraph = await readImpactGraph(workspaceRoot).catch(() => null);
      const raw = [
        ...(await retrieveDecisions(workspaceRoot, ctx)),
        ...(await retrieveEvolutionItems(workspaceRoot, ctx)),
      ];
      const ranked = rankContextItems(raw, ctx, impactGraph);
      return buildContextPackage({
        source: pkg.source,
        ctx,
        plan: {
          sources: ['decision', 'evolution'],
          priority: { decision: 1, evolution: 2 },
          reason: ['decision-context'],
        },
        ranked,
        budget: request.budget ?? DEFAULT_CONTEXT_BUDGET,
        trigger: pkg.trigger,
        fingerprint: pkg.fingerprint,
      });
    }
    return pkg;
  });
}

/** retrieveConstraints() — constraint items (+ stale soft constraints). */
export async function retrieveConstraintsContext(
  workspaceRoot: string,
  request: Omit<RetrievalRequest, 'source'> & { source?: string } = {},
): Promise<{
  workspaceRoot: string;
  constraints: Awaited<ReturnType<typeof listConstraints>>;
  items: RetrievedItem[];
  markdown: string;
}> {
  const req: RetrievalRequest = {
    id: makeRequestId(),
    source: request.source ?? 'manual',
    taskContext: request.taskContext,
    intent: request.intent ?? 'review',
    mode: request.mode,
  };
  const ctx = analyzeProjectContext(req);
  const impactGraph = await readImpactGraph(workspaceRoot).catch(() => null);
  const items = await retrieveConstraints(workspaceRoot, ctx);
  const ranked = rankContextItems(items, ctx, impactGraph);
  const markdown = [
    '# Constraints',
    '',
    ...ranked.items.map((i) => `- **${i.title}**\n  ${i.body}`),
  ].join('\n');
  return {
    workspaceRoot,
    constraints: await listConstraints(workspaceRoot),
    items: ranked.items,
    markdown,
  };
}

/** Alias matching V1 API name */
export const retrieveConstraintsApi = retrieveConstraintsContext;

export async function buildContextPackageFromRequest(
  workspaceRoot: string,
  request: RetrievalRequest,
): Promise<ContextPackage> {
  return retrieveContext(workspaceRoot, request);
}

export async function rankContext(
  workspaceRoot: string,
  request: RetrievalRequest,
  items: RetrievedItem[],
) {
  const ctx = analyzeProjectContext(request);
  const impactGraph = await readImpactGraph(workspaceRoot).catch(() => null);
  return rankContextItems(items, ctx, impactGraph);
}

/**
 * explainRetrieval() — why these items were included.
 */
export async function explainRetrieval(
  workspaceRoot: string,
  request: RetrievalRequest,
): Promise<{
  workspaceRoot: string;
  project_context: ProjectContext;
  plan: ReturnType<typeof buildRetrievalPlan>;
  trigger?: ContextPackage['trigger'];
  included: Array<{ id: string; type: string; reason: string; score: number; provenance?: RetrievedItem['provenance'] }>;
}> {
  const pkg = await retrieveContext(workspaceRoot, { ...request, bypassCache: true });
  return {
    workspaceRoot,
    project_context: pkg.project_context,
    plan: pkg.plan,
    trigger: pkg.trigger,
    included: pkg.explain.map((e, idx) => ({
      id: e.id,
      type: pkg.items[idx]?.type ?? 'unknown',
      reason: e.reason,
      score: e.score,
      provenance: pkg.items[idx]?.provenance,
    })),
  };
}
