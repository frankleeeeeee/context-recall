import * as fs from 'node:fs/promises';
import * as path from 'node:path';
import { getActiveTaskSession, finishTaskSession } from './taskSession.js';

/** 优化.md Step 3 — default idle window (ms). IDE may pass a longer value. */
export const DEFAULT_TASK_IDLE_MS = 5000;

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

async function isGitWorkingTreeQuiet(workspaceRoot: string): Promise<boolean> {
  try {
    const { execFile } = await import('node:child_process');
    const { promisify } = await import('node:util');
    const execFileAsync = promisify(execFile);
    // Compare porcelain snapshots ~1.2s apart — quiet when no new churn lines appear
    const opts = { cwd: path.resolve(workspaceRoot), timeout: 8000, windowsHide: true as const };
    const a = await execFileAsync('git', ['status', '--porcelain', '-uno'], opts);
    await new Promise((r) => setTimeout(r, 1200));
    const b = await execFileAsync('git', ['status', '--porcelain', '-uno'], opts);
    return String(a.stdout ?? '') === String(b.stdout ?? '');
  } catch {
    return true;
  }
}

/**
 * TaskBoundaryDetector — finish task when idle + no AI op + git considered stable.
 * On finish, caller should run Decision Evolution detect.
 */
export async function detectTaskBoundary(
  workspaceRoot: string,
  input: TaskBoundaryInput = {},
): Promise<TaskBoundaryResult> {
  const session = await getActiveTaskSession(workspaceRoot);
  if (!session) {
    return { finished: false, should_run_evolution: false };
  }

  const idleMs = input.idleMs ?? DEFAULT_TASK_IDLE_MS;
  const last = Date.parse(session.last_activity_at);
  const idle = Number.isFinite(last) ? Date.now() - last : idleMs + 1;

  if (idle < idleMs) {
    return { finished: false, should_run_evolution: false, taskId: session.id };
  }
  if (input.aiOperationActive === true) {
    return { finished: false, should_run_evolution: false, taskId: session.id };
  }

  const gitOk =
    input.gitDiffStable !== undefined
      ? input.gitDiffStable
      : await isGitWorkingTreeQuiet(workspaceRoot);
  if (!gitOk) {
    return { finished: false, should_run_evolution: false, taskId: session.id };
  }

  const finished = await finishTaskSession(workspaceRoot, 'task_boundary', session.id);
  return {
    finished: !!finished,
    reason: 'idle_and_stable',
    taskId: session.id,
    should_run_evolution: true,
  };
}

/** Collect affected paths from the most recent finished or active task. */
export async function collectTaskAffectedFiles(
  workspaceRoot: string,
  taskId?: string,
): Promise<string[]> {
  const { readTaskIndex, readTaskSession } = await import('./taskSession.js');
  const index = await readTaskIndex(workspaceRoot);
  const id = taskId ?? index?.recent_task_ids[0] ?? index?.active_task_id;
  if (!id) {
    return [];
  }
  const session = await readTaskSession(workspaceRoot, id);
  if (!session) {
    return [];
  }
  const paths = session.events.map((e) => e.path);
  return [...new Set(paths)].slice(0, 64);
}

/** Heuristic: large deletion burst in a task → CRITICAL candidate signal. */
export async function taskHasLargeDeletion(workspaceRoot: string, taskId?: string): Promise<boolean> {
  const { readTaskIndex, readTaskSession } = await import('./taskSession.js');
  const index = await readTaskIndex(workspaceRoot);
  const id = taskId ?? index?.active_task_id ?? index?.recent_task_ids[0];
  if (!id) {
    return false;
  }
  const session = await readTaskSession(workspaceRoot, id);
  if (!session) {
    return false;
  }
  const deletes = session.events.filter((e) => e.action === 'delete');
  if (deletes.length >= 8) {
    return true;
  }
  // Module-ish path removal
  const moduleDeletes = deletes.filter((e) =>
    /\/(src|packages|app|lib|modules|services)\//i.test(e.path) &&
    !/\.(test|spec|md|css|scss)$/i.test(e.path),
  );
  return moduleDeletes.length >= 3;
}

/** Ensure runtime/tasks directory exists (optional warm-up). */
export async function ensureTaskRuntime(workspaceRoot: string): Promise<void> {
  const { runtimeTasksDir } = await import('./taskPaths.js');
  await fs.mkdir(runtimeTasksDir(workspaceRoot), { recursive: true });
}
