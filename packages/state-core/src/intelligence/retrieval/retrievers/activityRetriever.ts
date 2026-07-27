/**
 * Recent Activity Retriever — task session / change activity (优化.md 调整 5).
 * Distinct from evolution timeline; answers "what happened recently".
 */
import {
  getActiveTaskSession,
  readTaskIndex,
  readTaskSession,
} from '../../decision-evolution/taskSession.js';
import type { ProjectContext, RetrievedItem } from '../types.js';

export async function retrieveActivityItems(
  workspaceRoot: string,
  ctx: ProjectContext,
): Promise<RetrievedItem[]> {
  const items: RetrievedItem[] = [];
  const index = await readTaskIndex(workspaceRoot).catch(() => null);
  const active = await getActiveTaskSession(workspaceRoot).catch(() => null);
  const ids = [
    ...(active ? [active.id] : []),
    ...((index?.recent_task_ids ?? []).filter((id) => id !== active?.id) ?? []),
  ].slice(0, 4);

  for (const id of ids) {
    const session = id === active?.id ? active : await readTaskSession(workspaceRoot, id);
    if (!session) {
      continue;
    }
    const paths = session.events.map((e) => e.path).slice(-12);
    const relevant =
      !ctx.domains.length ||
      paths.some((p) =>
        ctx.domains.some((d) => p.toLowerCase().includes(d) || p.toLowerCase().includes(d.slice(0, 4))),
      ) ||
      ctx.modules.some((m) => paths.some((p) => p.includes(m)));

    if (!relevant && ctx.operation !== 'debug' && ctx.risk !== 'high') {
      continue;
    }

    items.push({
      id: `activity_${session.id}`,
      type: 'activity',
      title: `Task ${session.id} (${session.status})`,
      body: paths.length
        ? `Files: ${paths.slice(0, 8).join(', ')}`
        : `Session ${session.start} → ${session.end ?? 'active'}`,
      at: session.last_activity_at,
      importance: 5,
      why_included: 'recent task session activity',
      provenance: {
        source_kind: 'task_session',
        session_id: session.id,
        file: `.contora/tasks/${session.id}.json`,
      },
      meta: { event_count: session.events.length, source: session.source },
    });
  }

  return items.slice(0, 8);
}

/** @deprecated Use retrieveActivityItems */
export const retrieveHistoryItems = retrieveActivityItems;
