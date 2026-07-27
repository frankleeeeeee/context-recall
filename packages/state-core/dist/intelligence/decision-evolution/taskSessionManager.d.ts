import type { TaskSession } from './changeEvent.js';
import type { ChangeEvent } from './changeEvent.js';
export type TaskSessionSource = 'ide' | 'mcp' | 'cli' | 'agent' | 'manual';
export declare class TaskSessionManager {
    readonly workspaceRoot: string;
    readonly source: TaskSessionSource;
    constructor(workspaceRoot: string, source?: TaskSessionSource);
    ensureRuntime(): Promise<void>;
    /** Get or create the active session for this workspace. */
    ensureActive(opts?: {
        taskId?: string;
    }): Promise<TaskSession>;
    getActive(): Promise<TaskSession | null>;
    activeId(): Promise<string | null>;
    noteChange(event: Omit<Partial<ChangeEvent>, 'action' | 'path'> & {
        path: string;
        action: ChangeEvent['action'];
        source?: string;
    }): Promise<TaskSession>;
    finish(reason?: string): Promise<TaskSession | null>;
    recentIds(): Promise<string[]>;
}
/** Process-local manager keyed by workspace + source (shared ID space per workspace). */
export declare function getTaskSessionManager(workspaceRoot: string, source?: TaskSessionSource): TaskSessionManager;
/** Prefer existing active session id across all sources for the workspace. */
export declare function resolveSharedTaskSessionId(workspaceRoot: string, source: TaskSessionSource): Promise<string>;
//# sourceMappingURL=taskSessionManager.d.ts.map