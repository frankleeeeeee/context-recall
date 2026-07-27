import type { ProjectContext, RetrievedItem } from '../types.js';
export declare function retrieveActivityItems(workspaceRoot: string, ctx: ProjectContext): Promise<RetrievedItem[]>;
/** @deprecated Use retrieveActivityItems */
export declare const retrieveHistoryItems: typeof retrieveActivityItems;
//# sourceMappingURL=activityRetriever.d.ts.map