import { writeJsonFile } from '../dimensions/io.js';
import { domainLabel, scoreTransition } from './fingerprint.js';
import { stateTransitionPath } from './paths.js';
import { domainKey } from './stateAnalyzer.js';
import type {
  EvolutionDomain,
  ProjectStateSnapshot,
  StateTransitionEvent,
} from './types.js';
import { STATE_TRANSITION_SCHEMA } from './types.js';

const TRACKED_DOMAINS: EvolutionDomain[] = [
  'database',
  'authentication',
  'security',
  'architecture',
  'api_contract',
  'cache',
  'deployment',
  'dependency',
  'config',
  'ui',
];

function makeId(domain: EvolutionDomain): string {
  return `st_${domain}_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 6)}`;
}

/** Compare before/after project-state snapshots → state transition facts (not decisions). */
export function detectStateTransitions(
  before: ProjectStateSnapshot | null,
  after: ProjectStateSnapshot,
  opts?: { sessionId?: string; affectedFiles?: string[] },
): StateTransitionEvent[] {
  const transitions: StateTransitionEvent[] = [];
  const timestamp = after.updated_at;
  const affectedFiles = opts?.affectedFiles?.length
    ? opts.affectedFiles
    : after.source_files;

  for (const domain of TRACKED_DOMAINS) {
    const prevVal = before?.domains[domain];
    const nextVal = after.domains[domain];
    const prevKey = domainKey(domain, prevVal);
    const nextKey = domainKey(domain, nextVal);
    if (prevKey === nextKey) {
      continue;
    }
    // First baseline: only emit when we had a previous snapshot (avoid flooding on init).
    if (!before) {
      continue;
    }
    // Ignore pure "none → something" noise for ui/config unless type meaningfully changes.
    if (domain === 'ui' && prevKey === 'none') {
      continue;
    }
    const score = scoreTransition(domain, prevKey !== 'none' && nextKey !== 'none' ? 20 : 0);
    transitions.push({
      schema: STATE_TRANSITION_SCHEMA,
      id: makeId(domain),
      type: 'state_transition',
      domain,
      before: prevVal ?? (prevKey === 'none' ? null : prevKey),
      after: nextVal ?? (nextKey === 'none' ? null : nextKey),
      affectedFiles,
      sessionId: opts?.sessionId,
      timestamp,
      score,
    });
  }

  return transitions;
}

export async function persistStateTransition(
  workspaceRoot: string,
  event: StateTransitionEvent,
): Promise<void> {
  // Canonical: decision-events/transitions/ (微调 §8)
  await writeJsonFile(stateTransitionPath(workspaceRoot, event.id), event);
  // Mirror legacy path for older readers
  const { legacyStateTransitionPath } = await import('./paths.js');
  await writeJsonFile(legacyStateTransitionPath(workspaceRoot, event.id), event);
}

export function formatTransitionTrigger(event: StateTransitionEvent): string {
  return `${event.domain} transition: ${domainLabel(event.before)} → ${domainLabel(event.after)}`;
}
