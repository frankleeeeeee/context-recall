/**
 * Retrieval Intelligence Layer — public exports.
 * Delivers Decision Evolution intelligence to IDE / MCP / CLI before AI work.
 */
export type {
  RetrievalSourceKind,
  RetrievalIntent,
  RetrievalMode,
  RetrievalSourceName,
  RetrievalTaskContext,
  RetrievalRequest,
  RetrievalTriggerInfo,
  ContextFingerprintInfo,
  ProjectContext,
  RetrievalPlan,
  RetrievedItemType,
  RetrievedItem,
  RetrievalProvenance,
  RankedRetrieval,
  ContextPackage,
  ProjectConstraint,
  ConstraintSeverity,
  ConstraintType,
  DecisionIndexArtifact,
  EntityIndexArtifact,
  EvolutionIndexArtifact,
} from './types.js';

export {
  RETRIEVAL_CONTEXT_PACKAGE_SCHEMA,
  CONSTRAINT_SCHEMA,
} from './types.js';

export {
  retrievalRoot,
  retrievalIndexDir,
  decisionIndexPath,
  entityIndexPath,
  evolutionIndexPath,
  retrievalCacheDir,
  retrievalLogDir,
  constraintsDir,
  constraintPath,
} from './paths.js';

export { analyzeProjectContext } from './context/contextAnalyzer.js';
export { classifyIntent } from './context/intentClassifier.js';
export { extractDomains, extractEntities, extractModules } from './context/entityExtractor.js';
export { buildRetrievalPlan } from './router/retrievalRouter.js';
export { planForMode, resolveModeBudget, MODE_BUDGET } from './router/retrievalPlan.js';

export { retrieveDecisions } from './retrievers/decisionRetriever.js';
export { retrieveEvolutionItems } from './retrievers/evolutionRetriever.js';
export {
  retrieveConstraints,
  listConstraints,
  writeConstraint,
} from './retrievers/constraintRetriever.js';
export { retrieveStateItems } from './retrievers/stateRetriever.js';
export { retrieveActivityItems, retrieveHistoryItems } from './retrievers/activityRetriever.js';

export { rankContextItems, scoreRetrievedItem } from './ranking/contextRanker.js';
export { dependencyAffinityPoints } from './ranking/dependencyAffinity.js';
export { SCORE_WEIGHTS, recencyPoints, confidencePoints } from './ranking/scoring.js';
export {
  applyBudget,
  defaultAllocation,
  estimateTokens,
  DEFAULT_CONTEXT_BUDGET,
  BASE_ALLOCATION_AT_4000,
} from './builder/budgetManager.js';
export {
  buildContextPackage,
  buildSkippedContextPackage,
  formatContextMarkdown,
} from './builder/contextBuilder.js';

export {
  readDecisionIndex,
  rebuildDecisionIndex,
  ensureDecisionIndex,
} from './index/decisionIndex.js';
export {
  readEntityIndex,
  rebuildEntityIndex,
  ensureEntityIndex,
} from './index/entityIndex.js';
export {
  readEvolutionIndex,
  rebuildEvolutionIndex,
  ensureEvolutionIndex,
} from './index/evolutionIndex.js';
export { rebuildAllRetrievalIndexes } from './index/rebuildIndexes.js';
export {
  readCachedPackage,
  writeCachedPackage,
  clearRetrievalCache,
  cacheKey,
  buildContextFingerprint,
  fingerprintHash,
} from './cache/contextCache.js';

export { evaluateRetrievalTrigger } from './trigger/retrievalTrigger.js';
export {
  detectHighRiskDomains,
  isHighRiskContext,
  isActionIntent,
  isLowSignalIntent,
} from './trigger/riskDetector.js';

export {
  retrieveContext,
  retrieveDecisionContext,
  retrieveConstraintsContext,
  retrieveConstraintsApi,
  buildContextPackageFromRequest,
  rankContext,
  explainRetrieval,
} from './pipeline.js';
