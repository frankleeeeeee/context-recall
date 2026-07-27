import type { DecisionIndexArtifact } from '../types.js';
export declare function readDecisionIndex(workspaceRoot: string): Promise<DecisionIndexArtifact | null>;
export declare function rebuildDecisionIndex(workspaceRoot: string): Promise<DecisionIndexArtifact>;
export declare function ensureDecisionIndex(workspaceRoot: string): Promise<DecisionIndexArtifact>;
//# sourceMappingURL=decisionIndex.d.ts.map