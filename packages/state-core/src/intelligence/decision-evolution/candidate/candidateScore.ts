/**
 * Normalized Candidate Score 0–100 (微调 §3) — avoids unbounded additive explosion.
 *
 * CandidateScore =
 *   StateTransition * 0.4
 * + Pattern         * 0.2
 * + Impact          * 0.2
 * + Dependency      * 0.1
 * + Conflict        * 0.1
 *
 * Each component is first normalized to 0–100 against its raw cap.
 */
export const CANDIDATE_WEIGHTS = {
  state_transition: 0.4,
  architecture_pattern: 0.2,
  impact: 0.2,
  dependency: 0.1,
  historical_conflict: 0.1,
} as const;

/** Raw caps used to normalize each layer to 0–100 before weighting. */
export const CANDIDATE_RAW_CAPS = {
  state_transition: 80,
  architecture_pattern: 100, // stacked domain patterns
  impact: 30,
  dependency: 20,
  historical_conflict: 50,
} as const;

/** Tier thresholds on normalized 0–100 score. */
export const CANDIDATE_IGNORE_BELOW = 40;
export const CANDIDATE_OBSERVE_BELOW = 80;

export type CandidateTier = 'ignore' | 'observe' | 'candidate';

export function normalizeComponent(raw: number, cap: number): number {
  if (cap <= 0) {
    return 0;
  }
  return Math.max(0, Math.min(100, (raw / cap) * 100));
}

export function normalizeCandidateScore(raw: {
  state_transition: number;
  architecture_pattern: number;
  dependency: number;
  impact: number;
  historical_conflict: number;
}): { total: number; normalized: typeof raw } {
  const normalized = {
    state_transition: normalizeComponent(raw.state_transition, CANDIDATE_RAW_CAPS.state_transition),
    architecture_pattern: normalizeComponent(
      raw.architecture_pattern,
      CANDIDATE_RAW_CAPS.architecture_pattern,
    ),
    impact: normalizeComponent(raw.impact, CANDIDATE_RAW_CAPS.impact),
    dependency: normalizeComponent(raw.dependency, CANDIDATE_RAW_CAPS.dependency),
    historical_conflict: normalizeComponent(
      raw.historical_conflict,
      CANDIDATE_RAW_CAPS.historical_conflict,
    ),
  };

  const total = Math.round(
    normalized.state_transition * CANDIDATE_WEIGHTS.state_transition +
      normalized.architecture_pattern * CANDIDATE_WEIGHTS.architecture_pattern +
      normalized.impact * CANDIDATE_WEIGHTS.impact +
      normalized.dependency * CANDIDATE_WEIGHTS.dependency +
      normalized.historical_conflict * CANDIDATE_WEIGHTS.historical_conflict,
  );

  return { total: Math.max(0, Math.min(100, total)), normalized };
}

export function tierFromCandidateScore(total: number): CandidateTier {
  if (total < CANDIDATE_IGNORE_BELOW) {
    return 'ignore';
  }
  if (total < CANDIDATE_OBSERVE_BELOW) {
    return 'observe';
  }
  return 'candidate';
}

/** @deprecated raw layer point — kept for evidence display */
export const STATE_TRANSITION_POINTS = 80;
