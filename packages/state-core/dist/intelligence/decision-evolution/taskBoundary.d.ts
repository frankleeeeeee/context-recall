/** 优化.md Step 3 — default idle window (ms). IDE may pass a longer value. */
export declare const DEFAULT_TASK_IDLE_MS = 5000;
export interface TaskBoundaryInput {
    /** No file events for this long */
    idleMs?: number;
    /** True while an AI coding agent / LLM export is running */
    aiOperationActive?: boolean;
    /** When false, git working tree still changing */
    gitDiffStable?: boolean;
}
export interface TaskBoundaryResult {
    finished: boolean;
    reason?: string;
    taskId?: string;
    should_run_evolution: boolean;
}
/**
 * TaskBoundaryDetector — finish task when idle + no AI op + git considered stable.
 * On finish, caller should run Decision Evolution detect.
 */
export declare function detectTaskBoundary(workspaceRoot: string, input?: TaskBoundaryInput): Promise<TaskBoundaryResult>;
/** Collect affected paths from the most recent finished or active task. */
export declare function collectTaskAffectedFiles(workspaceRoot: string, taskId?: string): Promise<string[]>;
/** Heuristic: large deletion burst in a task → CRITICAL candidate signal. */
export declare function taskHasLargeDeletion(workspaceRoot: string, taskId?: string): Promise<boolean>;
/** Ensure runtime/tasks directory exists (optional warm-up). */
export declare function ensureTaskRuntime(workspaceRoot: string): Promise<void>;
//# sourceMappingURL=taskBoundary.d.ts.map