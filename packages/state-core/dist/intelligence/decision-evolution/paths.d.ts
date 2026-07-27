export declare const STATE_DIR = "state";
export declare const PROJECT_STATE_FILE = "project-state.json";
/** Legacy path — still written for compatibility */
export declare const STATE_TRANSITION_DIR: string;
export declare const COGNITIVE_FILE_CHANGES_DIR: string;
/** Canonical decision-event facts (微调 §8) — separate from decisions / evolution */
export declare const DECISION_EVENTS_DIR = "decision-events";
export declare const DECISION_EVENTS_TRANSITIONS_DIR: string;
export declare const PENDING_DECISIONS_DIR: string;
export declare const EVOLUTION_DIR = "evolution";
export declare const DECISION_EVOLUTION_GRAPH_FILE = "decision_evolution_graph.json";
export declare const EVIDENCE_DIR: string;
export declare function projectStatePath(workspaceRoot: string): string;
export declare function stateTransitionDir(workspaceRoot: string): string;
export declare function decisionEventsTransitionsDir(workspaceRoot: string): string;
export declare function stateTransitionPath(workspaceRoot: string, id: string): string;
/** Legacy cognitive-events path (mirror). */
export declare function legacyStateTransitionPath(workspaceRoot: string, id: string): string;
export declare function cognitiveFileChangePath(workspaceRoot: string, id: string): string;
export declare function evidencePath(workspaceRoot: string, candidateId: string): string;
export declare function pendingDecisionsDir(workspaceRoot: string): string;
export declare function pendingDecisionPath(workspaceRoot: string, id: string): string;
export declare function decisionEvolutionGraphPath(workspaceRoot: string): string;
//# sourceMappingURL=paths.d.ts.map