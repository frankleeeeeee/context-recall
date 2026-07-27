/**
 * Unified Task Session manager (微调 §5) — one ID source for IDE / MCP / CLI
 * so Evolution Graph provenance does not fragment across surfaces.
 */
import {
  finishTaskSession,
  getActiveTaskSession,
  readTaskIndex,
  recordChangeEvent,
  startTaskSession,
} from './taskSession.js';
import type { TaskSession } from './changeEvent.js';
import type { ChangeEvent } from './changeEvent.js';
import { ensureTaskRuntime } from './taskBoundary.js';

export type TaskSessionSource = 'ide' | 'mcp' | 'cli' | 'agent' | 'manual';

export class TaskSessionManager {
  constructor(
    readonly workspaceRoot: string,
    readonly source: TaskSessionSource = 'ide',
  ) {}

  async ensureRuntime(): Promise<void> {
    await ensureTaskRuntime(this.workspaceRoot);
  }

  /** Get or create the active session for this workspace. */
  async ensureActive(opts?: { taskId?: string }): Promise<TaskSession> {
    await this.ensureRuntime();
    return startTaskSession(this.workspaceRoot, {
      source: this.source,
      taskId: opts?.taskId,
    });
  }

  async getActive(): Promise<TaskSession | null> {
    return getActiveTaskSession(this.workspaceRoot);
  }

  async activeId(): Promise<string | null> {
    const s = await this.getActive();
    return s?.id ?? null;
  }

  async noteChange(
    event: Omit<Partial<ChangeEvent>, 'action' | 'path'> & {
      path: string;
      action: ChangeEvent['action'];
      source?: string;
    },
  ): Promise<TaskSession> {
    await this.ensureRuntime();
    return recordChangeEvent(
      this.workspaceRoot,
      event as ChangeEvent,
      { source: this.source },
    );
  }

  async finish(reason = 'manual'): Promise<TaskSession | null> {
    return finishTaskSession(this.workspaceRoot, reason);
  }

  async recentIds(): Promise<string[]> {
    const index = await readTaskIndex(this.workspaceRoot);
    return index?.recent_task_ids ?? [];
  }
}

const managers = new Map<string, TaskSessionManager>();

/** Process-local manager keyed by workspace + source (shared ID space per workspace). */
export function getTaskSessionManager(
  workspaceRoot: string,
  source: TaskSessionSource = 'ide',
): TaskSessionManager {
  const key = `${workspaceRoot.replace(/\\/g, '/')}::${source}`;
  let m = managers.get(key);
  if (!m) {
    m = new TaskSessionManager(workspaceRoot, source);
    managers.set(key, m);
  }
  return m;
}

/** Prefer existing active session id across all sources for the workspace. */
export async function resolveSharedTaskSessionId(
  workspaceRoot: string,
  source: TaskSessionSource,
): Promise<string> {
  const active = await getActiveTaskSession(workspaceRoot);
  if (active) {
    return active.id;
  }
  const session = await getTaskSessionManager(workspaceRoot, source).ensureActive();
  return session.id;
}
