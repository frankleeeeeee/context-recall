/**
 * Context Builder — format ranked items into AI-readable markdown (V1 §9). Formatter only.
 */
import type {
  ContextFingerprintInfo,
  ContextPackage,
  ProjectContext,
  RankedRetrieval,
  RetrievalPlan,
  RetrievalTriggerInfo,
  RetrievedItem,
} from '../types.js';
import { RETRIEVAL_CONTEXT_PACKAGE_SCHEMA } from '../types.js';
import { applyBudget, DEFAULT_CONTEXT_BUDGET } from './budgetManager.js';

function section(title: string, lines: string[]): string {
  if (!lines.length) {
    return '';
  }
  return `## ${title}\n\n${lines.join('\n\n')}\n`;
}

export function formatContextMarkdown(
  ctx: ProjectContext,
  items: RetrievedItem[],
): string {
  const state = items
    .filter((i) => i.type === 'state')
    .map((i) => `- **${i.title}**${i.body && i.body !== i.title ? `\n  ${i.body}` : ''}`);
  const decisions = items
    .filter((i) => i.type === 'decision')
    .map(
      (i) =>
        `- **${i.title}**${i.confidence != null ? ` (confidence ${i.confidence.toFixed(2)})` : ''}${
          i.stale ? ' ⚠ stale' : ''
        }\n  Why: ${i.body}`,
    );
  const constraints = items
    .filter((i) => i.type === 'constraint')
    .map((i) => `- **${i.title}**\n  ${i.body}`);
  const evolution = items
    .filter((i) => i.type === 'evolution')
    .map((i) => `- **${i.title}**\n  ${i.body}`);
  const activity = items
    .filter((i) => i.type === 'activity')
    .map((i) => `- **${i.title}**\n  ${i.body}`);

  const header = [
    '# Project Context',
    '',
    `Operation: ${ctx.operation} · Risk: ${ctx.risk}`,
    ctx.domains.length ? `Domains: ${ctx.domains.join(', ')}` : '',
    ctx.modules.length ? `Modules: ${ctx.modules.join(', ')}` : '',
    '',
  ]
    .filter(Boolean)
    .join('\n');

  return [
    header,
    section('Current State', state),
    section('Historical Decisions', decisions),
    section('Constraints', constraints),
    section('Evolution', evolution),
    section('Recent Activity', activity),
  ]
    .filter(Boolean)
    .join('\n');
}

export function buildContextPackage(args: {
  source: string;
  ctx: ProjectContext;
  plan: RetrievalPlan;
  ranked: RankedRetrieval;
  budget?: number;
  trigger?: RetrievalTriggerInfo;
  fingerprint?: ContextFingerprintInfo;
}): ContextPackage {
  const limit = args.budget ?? DEFAULT_CONTEXT_BUDGET;
  const trimmed = applyBudget(args.ranked.items, args.ctx, limit);
  const markdown = formatContextMarkdown(args.ctx, trimmed.items);
  const explain = trimmed.items.map((i) => ({
    id: i.id,
    reason: i.why_included ?? '',
    score: i.score ?? 0,
  }));

  return {
    schema: RETRIEVAL_CONTEXT_PACKAGE_SCHEMA,
    id: `rcp_${Date.now().toString(36)}`,
    created_at: new Date().toISOString(),
    source: args.source,
    project_context: args.ctx,
    plan: args.plan,
    markdown,
    items: trimmed.items,
    budget: {
      limit,
      used_estimate: trimmed.used_estimate,
      allocation: trimmed.allocation,
    },
    explain,
    trigger: args.trigger,
    fingerprint: args.fingerprint,
  };
}

export function buildSkippedContextPackage(args: {
  source: string;
  ctx: ProjectContext;
  budget?: number;
  trigger: RetrievalTriggerInfo;
  fingerprint?: ContextFingerprintInfo;
}): ContextPackage {
  const limit = args.budget ?? DEFAULT_CONTEXT_BUDGET;
  const markdown = [
    '# Project Context',
    '',
    'Retrieval skipped for this low-signal task.',
    '',
    `Operation: ${args.ctx.operation} · Risk: ${args.ctx.risk}`,
    args.trigger.reasons.length ? `Trigger: ${args.trigger.reasons.join('; ')}` : '',
  ]
    .filter(Boolean)
    .join('\n');

  return {
    schema: RETRIEVAL_CONTEXT_PACKAGE_SCHEMA,
    id: `rcp_${Date.now().toString(36)}`,
    created_at: new Date().toISOString(),
    source: args.source,
    project_context: args.ctx,
    plan: { sources: [], priority: {}, reason: args.trigger.reasons },
    markdown,
    items: [],
    budget: { limit, used_estimate: 0, allocation: {} },
    explain: [],
    trigger: args.trigger,
    fingerprint: args.fingerprint,
  };
}
