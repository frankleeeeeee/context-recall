"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.retrieveHistoryItems = void 0;
exports.retrieveActivityItems = retrieveActivityItems;
/**
 * Recent Activity Retriever — task session / change activity (优化.md 调整 5).
 * Distinct from evolution timeline; answers "what happened recently".
 */
const taskSession_js_1 = require("../../decision-evolution/taskSession.js");
async function retrieveActivityItems(workspaceRoot, ctx) {
    const items = [];
    const index = await (0, taskSession_js_1.readTaskIndex)(workspaceRoot).catch(() => null);
    const active = await (0, taskSession_js_1.getActiveTaskSession)(workspaceRoot).catch(() => null);
    const ids = [
        ...(active ? [active.id] : []),
        ...((index?.recent_task_ids ?? []).filter((id) => id !== active?.id) ?? []),
    ].slice(0, 4);
    for (const id of ids) {
        const session = id === active?.id ? active : await (0, taskSession_js_1.readTaskSession)(workspaceRoot, id);
        if (!session) {
            continue;
        }
        const paths = session.events.map((e) => e.path).slice(-12);
        const relevant = !ctx.domains.length ||
            paths.some((p) => ctx.domains.some((d) => p.toLowerCase().includes(d) || p.toLowerCase().includes(d.slice(0, 4)))) ||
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
exports.retrieveHistoryItems = retrieveActivityItems;
