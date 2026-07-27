import type { ChangeEvent, TaskIndex, TaskSession } from './changeEvent.js';
export declare function readTaskIndex(workspaceRoot: string): Promise<TaskIndex | null>;
export declare function readTaskSession(workspaceRoot: string, taskId: string): Promise<TaskSession | null>;
/** Start (or return) an active task session — 优化.md Step 1. */
export declare function startTaskSession(workspaceRoot: string, opts?: {
    source?: string;
    taskId?: string;
}): Promise<TaskSession>;
/** Append a ChangeEvent to the active task (auto-starts if needed). */
export declare function recordChangeEvent(workspaceRoot: string, event: ChangeEvent, opts?: {
    source?: string;
}): Promise<TaskSession>;
export declare function finishTaskSession(workspaceRoot: string, reason?: string, taskId?: string): Promise<TaskSession | null>;
export declare function getActiveTaskSession(workspaceRoot: string): Promise<TaskSession | null>;
//# sourceMappingURL=taskSession.d.ts.map