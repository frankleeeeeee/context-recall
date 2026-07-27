export type {
  EvolutionDomain,
  PendingDecisionStatus,
  DecisionSeverity,
  DomainStateValue,
  ProjectStateSnapshot,
  StateTransitionEvent,
  PendingDecisionSummary,
  PendingDecision,
  DecisionCommitInput,
  DecisionCommitResult,
  DecisionEvolutionEdge,
  DecisionEvolutionGraph,
  DecisionEvolutionDetectResult,
} from './types.js';

export type { ChangeEvent, ChangeEventAction, ChangeEventSource, TaskSession, TaskIndex } from './changeEvent.js';
export {
  TASK_SESSION_SCHEMA,
  CHANGE_EVENT_SCHEMA,
  normalizeChangeEvent,
} from './changeEvent.js';

export {
  publishChangeEvent,
  publishChangeEvents,
  publishGitWorkingTreeChanges,
  parseGitNameStatus,
  subscribeChangeEvents,
  type PublishChangeInput,
  type ChangeEventListener,
} from './changeEventBus.js';

export {
  createReviewManager,
  ReviewManager,
  toSpecReviewStatus,
  fromSpecReviewStatus,
  type SpecReviewStatus,
} from './review/ReviewManager.js';

export {
  markConflictingDecisionsStale,
  findSupersededDecisionId,
  type StaleMarkResult,
} from './lifecycleStaleBridge.js';

export {
  detectTransition,
  createDecisionReview,
  getPendingDecisions,
  acceptDecision,
  ignoreDecision,
} from './pilApi.js';

export {
  PROJECT_STATE_SCHEMA,
  STATE_TRANSITION_SCHEMA,
  PENDING_DECISION_SCHEMA,
  DECISION_EVOLUTION_GRAPH_SCHEMA,
} from './types.js';

export {
  projectStatePath,
  stateTransitionDir,
  stateTransitionPath,
  decisionEventsTransitionsDir,
  legacyStateTransitionPath,
  evidencePath,
  pendingDecisionsDir,
  pendingDecisionPath,
  decisionEvolutionGraphPath,
} from './paths.js';

export {
  DOMAIN_SCORE,
  PENDING_SCORE_THRESHOLD,
  domainLabel,
  fingerprintDomains,
  scoreTransition,
  shouldCreatePending,
} from './fingerprint.js';

export {
  DOMAIN_SCORE as DECISION_DOMAIN_SCORE,
  PENDING_SCORE_THRESHOLD as DECISION_PENDING_SCORE_THRESHOLD,
  scoreTransition as scoreDecisionTransition,
  shouldCreatePendingByScore,
} from './decisionScore.js';

export {
  resolveDecisionSeverity,
  shouldSurfacePending,
  severityRank,
  actionVerbForAccept,
} from './severity.js';

export {
  generateDecisionCandidates,
  shouldPromoteCandidate,
  CANDIDATE_IGNORE_BELOW,
  CANDIDATE_OBSERVE_BELOW,
  STATE_TRANSITION_POINTS,
  CANDIDATE_WEIGHTS,
  normalizeCandidateScore,
  tierFromCandidateScore,
  scoreImpactRadius,
  blastRadiusPoints,
  detectArchitecturePatterns,
  scoreDependencySignals,
  detectAddedCoreDeps,
  listCoreDependencyNames,
  scoreHistoricalConflict,
  DECISION_CANDIDATE_SCHEMA,
  type DecisionCandidate,
  type CandidateScoreBreakdown,
  type CandidateGenerationContext,
} from './candidate/index.js';

export {
  scoreDecisionSeverity,
  scoreDecisionSeverityAsync,
  domainWeightPoints,
  DOMAIN_WEIGHT,
  irreversibilityPoints,
  intentConfidencePoints,
  historicalImportancePoints,
  frequencyPenaltyPoints,
} from './severity/severityEngine.js';

export {
  buildDecisionEvidence,
  formatEvidenceLines,
  evidenceItemsOf,
  DECISION_EVIDENCE_SCHEMA,
  type DecisionEvidence,
  type DecisionEvidenceItem,
} from './evidence/evidenceBuilder.js';

export {
  TaskSessionManager,
  getTaskSessionManager,
  resolveSharedTaskSessionId,
  type TaskSessionSource,
} from './taskSessionManager.js';

export {
  buildProjectState,
  readProjectState,
  writeProjectState,
  domainKey,
} from './stateAnalyzer.js';

export {
  detectStateTransitions,
  persistStateTransition,
  formatTransitionTrigger,
} from './transitionDetector.js';

export { detectPendingDecisions, detectPendingDecisionsAsync } from './decisionDetector.js';
export { generatePendingSummary, enhancePendingSummaryWithAi } from './decisionGenerator.js';

export {
  writePendingDecision,
  readPendingDecision,
  listPendingDecisions,
  readDecisionEvolutionGraph,
  ignorePendingDecision,
  commitPendingDecision,
  mergeSupersededDecisions,
} from './commitManager.js';

export {
  startTaskSession,
  recordChangeEvent,
  finishTaskSession,
  getActiveTaskSession,
  readTaskSession,
  readTaskIndex,
} from './taskSession.js';

export {
  detectTaskBoundary,
  collectTaskAffectedFiles,
  taskHasLargeDeletion,
  ensureTaskRuntime,
  DEFAULT_TASK_IDLE_MS,
} from './taskBoundary.js';

export {
  runDecisionEvolutionDetect,
  inspectPendingDecisions,
  reviewDecision,
  getDecisionEvolution,
  ensureEvolutionTaskSession,
  type RunDecisionEvolutionOptions,
} from './pipeline.js';

/** Alias — Accept Decision (Reasoning State), not a Git commit. */
export { commitPendingDecision as captureDecisionCommit } from './commitManager.js';
export { commitPendingDecision as acceptPendingDecision } from './commitManager.js';
/** Alias — 优化.md L4 Lifecycle reviewDecision */
export { reviewDecision as reviewPendingDecision } from './pipeline.js';
