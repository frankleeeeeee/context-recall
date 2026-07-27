/**
 * Context Analyzer — rule-first (no LLM). Answers: what is the AI about to work on?
 */
import type {
  ProjectContext,
  RetrievalRequest,
  RetrievalTaskContext,
} from '../types.js';
import { classifyIntent } from './intentClassifier.js';
import { extractDomains, extractEntities, extractModules } from './entityExtractor.js';

function riskOf(domains: string[], intent: ProjectContext['operation']): ProjectContext['risk'] {
  if (domains.some((d) => d === 'security' || d === 'database' || d === 'authentication')) {
    return 'high';
  }
  if (intent === 'design' || domains.includes('deployment') || domains.includes('architecture')) {
    return 'medium';
  }
  return 'low';
}

export function analyzeProjectContext(request: RetrievalRequest): ProjectContext {
  const tc: RetrievalTaskContext = request.taskContext ?? {};
  const files = [
    ...new Set([...(tc.files ?? []), ...(tc.changedFiles ?? [])].map((f) => f.replace(/\\/g, '/'))),
  ];
  const text = tc.text ?? '';
  const operation = request.intent ?? classifyIntent(text, files);
  const domains = extractDomains(files, text);
  const modules = extractModules(files);
  const entities = extractEntities(files, text);
  const signals: string[] = [];
  if (files.length) {
    signals.push(`files:${files.length}`);
  }
  if (domains.length) {
    signals.push(`domains:${domains.join(',')}`);
  }
  if (operation !== 'unknown') {
    signals.push(`op:${operation}`);
  }
  if (request.mode) {
    signals.push(`mode:${request.mode}`);
  }

  return {
    domains: domains.length ? domains : files.length ? ['other'] : [],
    entities,
    modules,
    operation,
    risk: riskOf(domains, operation),
    signals,
  };
}
