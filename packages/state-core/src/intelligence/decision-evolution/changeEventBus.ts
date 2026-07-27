/**
 * ChangeEventBus — unified ingress for IDE / MCP / CLI (V2 §五).
 * Publishers append to the active TaskSession; subscribers get notify hooks.
 */
import type { ChangeEvent, ChangeEventAction, ChangeEventSource } from './changeEvent.js';
import { normalizeChangeEvent } from './changeEvent.js';
import { recordChangeEvent } from './taskSession.js';
import { getTaskSessionManager, type TaskSessionSource } from './taskSessionManager.js';
import { writeJsonFile } from '../dimensions/io.js';
import { cognitiveFileChangePath } from './paths.js';

/** Mirror canonical change facts under .contora/cognitive-events/ (优化.md 输入数据). */
async function mirrorChangeEventToCognitiveEvents(
  workspaceRoot: string,
  event: ChangeEvent,
): Promise<void> {
  await writeJsonFile(cognitiveFileChangePath(workspaceRoot, event.id), {
    type: 'file_change',
    action: event.action,
    files: [event.path],
    source: event.source,
    sessionId: event.sessionId,
    at: event.at,
  });
}

export type ChangeEventListener = (event: ChangeEvent, workspaceRoot: string) => void | Promise<void>;

const listeners = new Set<ChangeEventListener>();

export function subscribeChangeEvents(listener: ChangeEventListener): () => void {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}

export interface PublishChangeInput {
  path: string;
  action: ChangeEventAction;
  source: ChangeEventSource | TaskSessionSource | string;
  sessionId?: string;
  metadata?: ChangeEvent['metadata'];
  id?: string;
}

/** Publish one file change into Task Session + notify listeners. */
export async function publishChangeEvent(
  workspaceRoot: string,
  input: PublishChangeInput,
): Promise<ChangeEvent> {
  const source = (input.source as ChangeEventSource) || 'manual';
  const sessionId =
    input.sessionId ?? (await getTaskSessionManager(workspaceRoot, source as TaskSessionSource).activeId()) ?? undefined;

  const event = normalizeChangeEvent(
    {
      id: input.id,
      path: input.path,
      action: input.action,
      source,
      sessionId: sessionId ?? undefined,
      metadata: input.metadata,
    },
    { sessionId: sessionId ?? undefined, source },
  );

  const session = await recordChangeEvent(workspaceRoot, event, { source });
  event.sessionId = session.id;

  await mirrorChangeEventToCognitiveEvents(workspaceRoot, event).catch(() => undefined);

  for (const listener of listeners) {
    try {
      await listener(event, workspaceRoot);
    } catch {
      /* best-effort */
    }
  }
  return event;
}

/** Batch publish (CLI git diff / MCP multi-file tool result). */
export async function publishChangeEvents(
  workspaceRoot: string,
  inputs: PublishChangeInput[],
): Promise<ChangeEvent[]> {
  const out: ChangeEvent[] = [];
  for (const input of inputs) {
    out.push(await publishChangeEvent(workspaceRoot, input));
  }
  return out;
}

/**
 * Parse `git diff --name-status` / `git status --porcelain` style lines into publish inputs.
 * Status codes: A=create, M=modify, D=delete, R=rename.
 */
export function parseGitNameStatus(
  text: string,
  source: ChangeEventSource | string = 'cli',
): PublishChangeInput[] {
  const lines = text
    .split(/\r?\n/)
    .map((l) => l.trim())
    .filter(Boolean);
  const out: PublishChangeInput[] = [];
  for (const line of lines) {
    // porcelain: XY path  OR  name-status: A\tpath  OR  R100\told\tnew
    const tab = line.includes('\t') ? line.split('\t') : null;
    if (tab && tab.length >= 2) {
      const code = tab[0]!.trim().charAt(0).toUpperCase();
      const filePath = (tab[tab.length - 1] ?? '').trim().replace(/\\/g, '/');
      if (!filePath) {
        continue;
      }
      const action: ChangeEventAction =
        code === 'A' ? 'create' : code === 'D' ? 'delete' : code === 'R' ? 'rename' : 'modify';
      out.push({ path: filePath, action, source });
      continue;
    }
    const m = line.match(/^(.{2})\s+(.+)$/);
    if (m) {
      const xy = m[1]!;
      const filePath = m[2]!.replace(/\\/g, '/').trim();
      const code = xy.includes('D') ? 'D' : xy.includes('A') || xy.includes('?') ? 'A' : 'M';
      const action: ChangeEventAction =
        code === 'A' ? 'create' : code === 'D' ? 'delete' : 'modify';
      out.push({ path: filePath, action, source });
    }
  }
  return out;
}

/** Collect working-tree changes via git and publish to Task Session. */
export async function publishGitWorkingTreeChanges(
  workspaceRoot: string,
  source: ChangeEventSource | string = 'cli',
): Promise<ChangeEvent[]> {
  try {
    const { execFile } = await import('node:child_process');
    const { promisify } = await import('node:util');
    const { resolve } = await import('node:path');
    const execFileAsync = promisify(execFile);
    const { stdout } = await execFileAsync(
      'git',
      ['status', '--porcelain', '-uno'],
      { cwd: resolve(workspaceRoot), timeout: 12000, windowsHide: true },
    );
    const inputs = parseGitNameStatus(String(stdout ?? ''), source);
    return publishChangeEvents(workspaceRoot, inputs);
  } catch {
    return [];
  }
}
