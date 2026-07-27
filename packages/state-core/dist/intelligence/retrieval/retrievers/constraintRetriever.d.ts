import type { ProjectConstraint, ProjectContext, RetrievedItem } from '../types.js';
export declare function listConstraints(workspaceRoot: string): Promise<ProjectConstraint[]>;
export declare function writeConstraint(workspaceRoot: string, constraint: ProjectConstraint): Promise<void>;
export declare function retrieveConstraints(workspaceRoot: string, ctx: ProjectContext): Promise<RetrievedItem[]>;
//# sourceMappingURL=constraintRetriever.d.ts.map