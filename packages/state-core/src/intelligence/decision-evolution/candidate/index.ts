export type {
  CandidateTier,
  CandidateScoreBreakdown,
  CandidateReason,
  DecisionCandidate,
  SeverityScoreBreakdown,
  SeverityScoreResult,
  CandidateGenerationContext,
} from './types.js';
export { DECISION_CANDIDATE_SCHEMA } from './types.js';

export {
  detectArchitecturePatterns,
  scoreDependencySignals,
  detectAddedCoreDeps,
  listCoreDependencyNames,
} from './architecturePattern.js';
export { scoreImpactRadius, blastRadiusPoints, resolveImpactModuleHint, resolveImpactModuleCount } from './impactRadius.js';
export { scoreHistoricalConflict } from './historicalConflict.js';
export {
  CANDIDATE_IGNORE_BELOW,
  CANDIDATE_OBSERVE_BELOW,
  STATE_TRANSITION_POINTS,
  CANDIDATE_WEIGHTS,
  normalizeCandidateScore,
  tierFromCandidateScore,
} from './candidateScore.js';
export {
  generateDecisionCandidates,
  shouldPromoteCandidate,
} from './candidateGenerator.js';
