/**
 * Risk detector — high-risk domains and intent signals for retrieval trigger (优化.md 调整 1).
 */
import type { ProjectContext, RetrievalIntent } from '../types.js';

const HIGH_RISK_DOMAINS = new Set([
  'database',
  'authentication',
  'auth',
  'security',
  'architecture',
  'deployment',
  'migration',
]);

const ACTION_INTENTS = new Set<RetrievalIntent>(['modify', 'debug', 'design', 'review']);
const LOW_SIGNAL_INTENTS = new Set<RetrievalIntent>(['explain']);

export function detectHighRiskDomains(domains: string[]): string[] {
  return domains.filter((d) => HIGH_RISK_DOMAINS.has(d));
}

export function isHighRiskContext(ctx: ProjectContext): boolean {
  return ctx.risk === 'high' || detectHighRiskDomains(ctx.domains).length > 0;
}

export function isActionIntent(intent: RetrievalIntent): boolean {
  return ACTION_INTENTS.has(intent);
}

export function isLowSignalIntent(intent: RetrievalIntent): boolean {
  return LOW_SIGNAL_INTENTS.has(intent);
}
