/**
 * Retrieval Trigger — decide when full retrieval is needed (优化.md 调整 1).
 */
import type { ProjectContext, RetrievalRequest, RetrievalTriggerInfo } from '../types.js';
import {
  detectHighRiskDomains,
  isActionIntent,
  isHighRiskContext,
  isLowSignalIntent,
} from './riskDetector.js';

const FORCE_MODES = new Set(['execution', 'handoff', 'intelligence', 'history']);

export function evaluateRetrievalTrigger(
  ctx: ProjectContext,
  request: RetrievalRequest,
): RetrievalTriggerInfo {
  const reasons: string[] = [];
  const mode = request.mode ?? 'context';
  const files = [
    ...(request.taskContext?.files ?? []),
    ...(request.taskContext?.changedFiles ?? []),
  ];

  if (request.bypassCache) {
    return { need_retrieval: true, reasons: ['bypass_cache'] };
  }

  if (FORCE_MODES.has(mode)) {
    reasons.push(`mode:${mode}`);
    return { need_retrieval: true, reasons };
  }

  const highRiskDomains = detectHighRiskDomains(ctx.domains);
  if (highRiskDomains.length) {
    reasons.push(...highRiskDomains.map((d) => `high-risk domain: ${d}`));
  }
  if (isHighRiskContext(ctx)) {
    reasons.push('elevated project risk');
  }
  if (isActionIntent(ctx.operation)) {
    reasons.push(`intent:${ctx.operation}`);
  }
  if (files.length > 0 && ctx.operation === 'modify') {
    reasons.push('active file modification context');
  }

  if (reasons.length > 0) {
    return { need_retrieval: true, reasons };
  }

  if (isLowSignalIntent(ctx.operation) && !files.length && ctx.domains.length <= 1) {
    return {
      need_retrieval: false,
      reasons: ['low-signal explain/read-only task without active files'],
    };
  }

  if (ctx.domains.length === 0 && !files.length) {
    return { need_retrieval: false, reasons: ['no task context signals'] };
  }

  return { need_retrieval: true, reasons: ['default project context retrieval'] };
}
