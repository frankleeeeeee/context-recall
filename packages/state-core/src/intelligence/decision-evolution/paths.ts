import * as path from 'node:path';
import { contoraRoot } from '../paths.js';

export const STATE_DIR = 'state';
export const PROJECT_STATE_FILE = 'project-state.json';
/** Legacy path — still written for compatibility */
export const STATE_TRANSITION_DIR = path.join('cognitive-events', 'state-transition');
export const COGNITIVE_FILE_CHANGES_DIR = path.join('cognitive-events', 'file-changes');
/** Canonical decision-event facts (微调 §8) — separate from decisions / evolution */
export const DECISION_EVENTS_DIR = 'decision-events';
export const DECISION_EVENTS_TRANSITIONS_DIR = path.join(DECISION_EVENTS_DIR, 'transitions');
export const PENDING_DECISIONS_DIR = path.join('lifecycle', 'pending-decisions');
export const EVOLUTION_DIR = 'evolution';
export const DECISION_EVOLUTION_GRAPH_FILE = 'decision_evolution_graph.json';
export const EVIDENCE_DIR = path.join('decision-events', 'evidence');

export function projectStatePath(workspaceRoot: string): string {
  return path.join(contoraRoot(workspaceRoot), STATE_DIR, PROJECT_STATE_FILE);
}

export function stateTransitionDir(workspaceRoot: string): string {
  return path.join(contoraRoot(workspaceRoot), STATE_TRANSITION_DIR);
}

export function decisionEventsTransitionsDir(workspaceRoot: string): string {
  return path.join(contoraRoot(workspaceRoot), DECISION_EVENTS_TRANSITIONS_DIR);
}

export function stateTransitionPath(workspaceRoot: string, id: string): string {
  return path.join(decisionEventsTransitionsDir(workspaceRoot), `${id}.json`);
}

/** Legacy cognitive-events path (mirror). */
export function legacyStateTransitionPath(workspaceRoot: string, id: string): string {
  return path.join(stateTransitionDir(workspaceRoot), `${id}.json`);
}

export function cognitiveFileChangePath(workspaceRoot: string, id: string): string {
  return path.join(contoraRoot(workspaceRoot), COGNITIVE_FILE_CHANGES_DIR, `${id}.json`);
}

export function evidencePath(workspaceRoot: string, candidateId: string): string {
  return path.join(contoraRoot(workspaceRoot), EVIDENCE_DIR, `${candidateId}.json`);
}

export function pendingDecisionsDir(workspaceRoot: string): string {
  return path.join(contoraRoot(workspaceRoot), PENDING_DECISIONS_DIR);
}

export function pendingDecisionPath(workspaceRoot: string, id: string): string {
  return path.join(pendingDecisionsDir(workspaceRoot), `${id}.json`);
}

export function decisionEvolutionGraphPath(workspaceRoot: string): string {
  return path.join(contoraRoot(workspaceRoot), EVOLUTION_DIR, DECISION_EVOLUTION_GRAPH_FILE);
}
