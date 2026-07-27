import { readJsonFile, writeJsonFile } from '../dimensions/io.js';
import type { ChangeEvent, TaskIndex, TaskSession } from './changeEvent.js';
import { TASK_SESSION_SCHEMA, normalizeChangeEvent } from './changeEvent.js';
import { taskIndexPath, taskSessionPath } from './taskPaths.js';

function makeTaskId(): string {
  return `task_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 6)}`;
}

export async function readTaskIndex(workspaceRoot: string): Promise<TaskIndex | null> {
  const raw = await readJsonFile<TaskIndex>(taskIndexPath(workspaceRoot));
  if (raw?.schema === 'task_index.v1') {
    return raw;
  }
  return null;
}

export async function readTaskSession(
  workspaceRoot: string,
  taskId: string,
): Promise<TaskSession | null> {
  const raw = await readJsonFile<TaskSession>(taskSessionPath(workspaceRoot, taskId));
  if (raw?.schema === TASK_SESSION_SCHEMA && raw.id === taskId) {
    return raw;
  }
  return null;
}

async function writeIndex(
  workspaceRoot: string,
  activeId: string | null,
  recent: string[],
): Promise<TaskIndex> {
  const index: TaskIndex = {
    schema: 'task_index.v1',
    updated_at: new Date().toISOString(),
    active_task_id: activeId,
    recent_task_ids: recent.slice(0, 32),
  };
  await writeJsonFile(taskIndexPath(workspaceRoot), index);
  return index;
}

/** Start (or return) an active task session — 优化.md Step 1. */
export async function startTaskSession(
  workspaceRoot: string,
  opts?: { source?: string; taskId?: string },
): Promise<TaskSession> {
  const index = await readTaskIndex(workspaceRoot);
  if (index?.active_task_id) {
    const existing = await readTaskSession(workspaceRoot, index.active_task_id);
    if (existing?.status === 'active') {
      return existing;
    }
  }

  const now = new Date().toISOString();
  const session: TaskSession = {
    schema: TASK_SESSION_SCHEMA,
    id: opts?.taskId?.trim() || makeTaskId(),
    start: now,
    status: 'active',
    events: [],
    source: opts?.source,
    last_activity_at: now,
  };
  await writeJsonFile(taskSessionPath(workspaceRoot, session.id), session);
  const recent = [session.id, ...(index?.recent_task_ids ?? []).filter((id) => id !== session.id)];
  await writeIndex(workspaceRoot, session.id, recent);
  return session;
}

/** Append a ChangeEvent to the active task (auto-starts if needed). */
export async function recordChangeEvent(
  workspaceRoot: string,
  event: ChangeEvent,
  opts?: { source?: string },
): Promise<TaskSession> {
  const session = await startTaskSession(workspaceRoot, { source: opts?.source ?? event.source });
  const nextEvent = normalizeChangeEvent(event, {
    sessionId: session.id,
    source: opts?.source ?? event.source,
  });
  const next: TaskSession = {
    ...session,
    last_activity_at: nextEvent.at ?? new Date().toISOString(),
    events: [...session.events, nextEvent].slice(-500),
  };
  await writeJsonFile(taskSessionPath(workspaceRoot, next.id), next);
  return next;
}

export async function finishTaskSession(
  workspaceRoot: string,
  reason = 'manual',
  taskId?: string,
): Promise<TaskSession | null> {
  const index = await readTaskIndex(workspaceRoot);
  const id = taskId ?? index?.active_task_id;
  if (!id) {
    return null;
  }
  const session = await readTaskSession(workspaceRoot, id);
  if (!session || session.status !== 'active') {
    return null;
  }
  const now = new Date().toISOString();
  const finished: TaskSession = {
    ...session,
    status: 'finished',
    end: now,
    finished_reason: reason,
    last_activity_at: now,
  };
  await writeJsonFile(taskSessionPath(workspaceRoot, id), finished);
  await writeIndex(
    workspaceRoot,
    null,
    [id, ...(index?.recent_task_ids ?? []).filter((x) => x !== id)],
  );
  return finished;
}

export async function getActiveTaskSession(workspaceRoot: string): Promise<TaskSession | null> {
  const index = await readTaskIndex(workspaceRoot);
  if (!index?.active_task_id) {
    return null;
  }
  const session = await readTaskSession(workspaceRoot, index.active_task_id);
  return session?.status === 'active' ? session : null;
}
