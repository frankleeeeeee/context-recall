"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.readTaskIndex = readTaskIndex;
exports.readTaskSession = readTaskSession;
exports.startTaskSession = startTaskSession;
exports.recordChangeEvent = recordChangeEvent;
exports.finishTaskSession = finishTaskSession;
exports.getActiveTaskSession = getActiveTaskSession;
const io_js_1 = require("../dimensions/io.js");
const changeEvent_js_1 = require("./changeEvent.js");
const taskPaths_js_1 = require("./taskPaths.js");
function makeTaskId() {
    return `task_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 6)}`;
}
async function readTaskIndex(workspaceRoot) {
    const raw = await (0, io_js_1.readJsonFile)((0, taskPaths_js_1.taskIndexPath)(workspaceRoot));
    if (raw?.schema === 'task_index.v1') {
        return raw;
    }
    return null;
}
async function readTaskSession(workspaceRoot, taskId) {
    const raw = await (0, io_js_1.readJsonFile)((0, taskPaths_js_1.taskSessionPath)(workspaceRoot, taskId));
    if (raw?.schema === changeEvent_js_1.TASK_SESSION_SCHEMA && raw.id === taskId) {
        return raw;
    }
    return null;
}
async function writeIndex(workspaceRoot, activeId, recent) {
    const index = {
        schema: 'task_index.v1',
        updated_at: new Date().toISOString(),
        active_task_id: activeId,
        recent_task_ids: recent.slice(0, 32),
    };
    await (0, io_js_1.writeJsonFile)((0, taskPaths_js_1.taskIndexPath)(workspaceRoot), index);
    return index;
}
/** Start (or return) an active task session — 优化.md Step 1. */
async function startTaskSession(workspaceRoot, opts) {
    const index = await readTaskIndex(workspaceRoot);
    if (index?.active_task_id) {
        const existing = await readTaskSession(workspaceRoot, index.active_task_id);
        if (existing?.status === 'active') {
            return existing;
        }
    }
    const now = new Date().toISOString();
    const session = {
        schema: changeEvent_js_1.TASK_SESSION_SCHEMA,
        id: opts?.taskId?.trim() || makeTaskId(),
        start: now,
        status: 'active',
        events: [],
        source: opts?.source,
        last_activity_at: now,
    };
    await (0, io_js_1.writeJsonFile)((0, taskPaths_js_1.taskSessionPath)(workspaceRoot, session.id), session);
    const recent = [session.id, ...(index?.recent_task_ids ?? []).filter((id) => id !== session.id)];
    await writeIndex(workspaceRoot, session.id, recent);
    return session;
}
/** Append a ChangeEvent to the active task (auto-starts if needed). */
async function recordChangeEvent(workspaceRoot, event, opts) {
    const session = await startTaskSession(workspaceRoot, { source: opts?.source ?? event.source });
    const nextEvent = (0, changeEvent_js_1.normalizeChangeEvent)(event, {
        sessionId: session.id,
        source: opts?.source ?? event.source,
    });
    const next = {
        ...session,
        last_activity_at: nextEvent.at ?? new Date().toISOString(),
        events: [...session.events, nextEvent].slice(-500),
    };
    await (0, io_js_1.writeJsonFile)((0, taskPaths_js_1.taskSessionPath)(workspaceRoot, next.id), next);
    return next;
}
async function finishTaskSession(workspaceRoot, reason = 'manual', taskId) {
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
    const finished = {
        ...session,
        status: 'finished',
        end: now,
        finished_reason: reason,
        last_activity_at: now,
    };
    await (0, io_js_1.writeJsonFile)((0, taskPaths_js_1.taskSessionPath)(workspaceRoot, id), finished);
    await writeIndex(workspaceRoot, null, [id, ...(index?.recent_task_ids ?? []).filter((x) => x !== id)]);
    return finished;
}
async function getActiveTaskSession(workspaceRoot) {
    const index = await readTaskIndex(workspaceRoot);
    if (!index?.active_task_id) {
        return null;
    }
    const session = await readTaskSession(workspaceRoot, index.active_task_id);
    return session?.status === 'active' ? session : null;
}
