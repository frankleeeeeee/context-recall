import type { EvolutionDomain } from './types.js';

/**
 * Domain decision-score table (优化.md Step 5 / decision-score).
 * Used for confidence + legacy score>=60 gate; Severity is primary UX gate.
 */
export const DOMAIN_SCORE: Record<EvolutionDomain, number> = {
  database: 40,
  authentication: 40,
  security: 45,
  architecture: 40,
  api_contract: 35,
  cache: 30,
  deployment: 30,
  dependency: 20,
  config: 15,
  ui: 0,
  other: 10,
};

/** Legacy threshold — score >= 60 enters Pending when severity not used. */
export const PENDING_SCORE_THRESHOLD = 60;

export function scoreTransition(domain: EvolutionDomain, extra = 0): number {
  return (DOMAIN_SCORE[domain] ?? DOMAIN_SCORE.other) + extra;
}

export function shouldCreatePendingByScore(score: number): boolean {
  return score >= PENDING_SCORE_THRESHOLD;
}
