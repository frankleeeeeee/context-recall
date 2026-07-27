/**
 * Intent classifier — rule-first (优化.md Context Analyzer · no LLM).
 */
import type { RetrievalIntent } from '../types.js';

export function classifyIntent(text: string | undefined, files: string[]): RetrievalIntent {
  const t = (text ?? '').toLowerCase();
  if (/debug|fix|bug|error|fail|crash/.test(t)) {
    return 'debug';
  }
  if (/explain|why|how does|what is/.test(t)) {
    return 'explain';
  }
  if (/design|architect|propose|plan/.test(t)) {
    return 'design';
  }
  if (/review|audit|check/.test(t)) {
    return 'review';
  }
  if (/add|implement|modify|change|migrate|update|refactor|build/.test(t) || files.length) {
    return 'modify';
  }
  return 'unknown';
}
