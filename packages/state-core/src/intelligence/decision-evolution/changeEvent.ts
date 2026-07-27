/**
 * Unified change observation (优化.md / V2 §五) — facts only, not decisions.
 * Canonical schema: change_event.v1
 */
export const CHANGE_EVENT_SCHEMA = 'change_event.v1' as const;

export type ChangeEventSource = 'ide' | 'mcp' | 'cli' | 'agent' | 'manual';
export type ChangeEventAction = 'create' | 'modify' | 'delete' | 'rename';

export interface ChangeEventMetadata {
  language?: string;
  module?: string;
  [key: string]: unknown;
}

/**
 * Canonical ChangeEvent (V2).
 * Compat: `path` mirrors `filePath`; `action` mirrors `type` for create|modify|delete|rename.
 */
export interface ChangeEvent {
  schema?: typeof CHANGE_EVENT_SCHEMA;
  id: string;
  sessionId?: string;
  /** Surface that observed the change */
  source: ChangeEventSource | string;
  /** File action (spec uses `type`; we keep `action` + alias) */
  type?: ChangeEventAction;
  action: ChangeEventAction;
  /** Relative path (spec: filePath) */
  filePath?: string;
  path: string;
  timestamp?: number;
  at?: string;
  metadata?: ChangeEventMetadata;
}

export const TASK_SESSION_SCHEMA = 'task_session.v1' as const;

export interface TaskSession {
  schema: typeof TASK_SESSION_SCHEMA;
  id: string;
  start: string;
  end?: string;
  status: 'active' | 'finished';
  events: ChangeEvent[];
  source?: string;
  last_activity_at: string;
  finished_reason?: string;
}

export interface TaskIndex {
  schema: 'task_index.v1';
  updated_at: string;
  active_task_id: string | null;
  recent_task_ids: string[];
}

function makeChangeId(): string {
  return `chg_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 6)}`;
}

export function normalizeChangeEvent(
  input: Partial<ChangeEvent> & {
    path?: string;
    action?: ChangeEventAction;
    /** Legacy used `type: 'file_change'`; V2 uses action/type as create|modify|delete */
    type?: ChangeEventAction | 'file_change' | string;
  },
  defaults?: { sessionId?: string; source?: string },
): ChangeEvent {
  const rawType = input.type;
  const action: ChangeEventAction =
    input.action ??
    (rawType === 'create' ||
    rawType === 'modify' ||
    rawType === 'delete' ||
    rawType === 'rename'
      ? rawType
      : undefined) ??
    'modify';
  const path = (input.filePath ?? input.path ?? '').replace(/\\/g, '/');
  const nowIso = input.at ?? new Date().toISOString();
  const ts = input.timestamp ?? Date.parse(nowIso);
  return {
    schema: CHANGE_EVENT_SCHEMA,
    id: input.id?.trim() || makeChangeId(),
    sessionId: input.sessionId ?? defaults?.sessionId,
    source: (input.source as ChangeEventSource | string) ?? defaults?.source ?? 'manual',
    type: action,
    action,
    filePath: path,
    path,
    timestamp: Number.isFinite(ts) ? ts : Date.now(),
    at: nowIso,
    metadata: input.metadata,
  };
}
