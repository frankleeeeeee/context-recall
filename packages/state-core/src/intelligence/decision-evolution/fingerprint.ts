import { createHash } from 'node:crypto';
import type { DomainStateValue, EvolutionDomain, ProjectStateSnapshot } from './types.js';
import {
  DOMAIN_SCORE,
  PENDING_SCORE_THRESHOLD,
  scoreTransition,
  shouldCreatePendingByScore,
} from './decisionScore.js';

export {
  DOMAIN_SCORE,
  PENDING_SCORE_THRESHOLD,
  scoreTransition,
  shouldCreatePendingByScore as shouldCreatePending,
} from './decisionScore.js';

export function domainLabel(value: DomainStateValue | string | null | undefined): string {
  if (value == null) {
    return 'none';
  }
  if (typeof value === 'string') {
    return value;
  }
  if (typeof value.type === 'string' && value.type.trim()) {
    return value.type.trim();
  }
  return JSON.stringify(value);
}

export function fingerprintDomains(
  domains: ProjectStateSnapshot['domains'],
): string {
  const keys = Object.keys(domains).sort() as EvolutionDomain[];
  const payload = keys.map((k) => `${k}:${domainLabel(domains[k] ?? null)}`);
  return createHash('sha256').update(payload.join('|')).digest('hex').slice(0, 16);
}
