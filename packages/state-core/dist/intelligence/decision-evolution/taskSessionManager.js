"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.TaskSessionManager = void 0;
exports.getTaskSessionManager = getTaskSessionManager;
exports.resolveSharedTaskSessionId = resolveSharedTaskSessionId;
/**
 * Unified Task Session manager (微调 §5) — one ID source for IDE / MCP / CLI
 * so Evolution Graph provenance does not fragment across surfaces.
 */
const taskSession_js_1 = require("./taskSession.js");
const taskBoundary_js_1 = require("./taskBoundary.js");
class TaskSessionManager {
    workspaceRoot;
    source;
    constructor(workspaceRoot, source = 'ide') {
        this.workspaceRoot = workspaceRoot;
        this.source = source;
    }
    async ensureRuntime() {
        await (0, taskBoundary_js_1.ensureTaskRuntime)(this.workspaceRoot);
    }
    /** Get or create the active session for this workspace. */
    async ensureActive(opts) {
        await this.ensureRuntime();
        return (0, taskSession_js_1.startTaskSession)(this.workspaceRoot, {
            source: this.source,
            taskId: opts?.taskId,
        });
    }
    async getActive() {
        return (0, taskSession_js_1.getActiveTaskSession)(this.workspaceRoot);
    }
    async activeId() {
        const s = await this.getActive();
        return s?.id ?? null;
    }
    async noteChange(event) {
        await this.ensureRuntime();
        return (0, taskSession_js_1.recordChangeEvent)(this.workspaceRoot, event, { source: this.source });
    }
    async finish(reason = 'manual') {
        return (0, taskSession_js_1.finishTaskSession)(this.workspaceRoot, reason);
    }
    async recentIds() {
        const index = await (0, taskSession_js_1.readTaskIndex)(this.workspaceRoot);
        return index?.recent_task_ids ?? [];
    }
}
exports.TaskSessionManager = TaskSessionManager;
const managers = new Map();
/** Process-local manager keyed by workspace + source (shared ID space per workspace). */
function getTaskSessionManager(workspaceRoot, source = 'ide') {
    const key = `${workspaceRoot.replace(/\\/g, '/')}::${source}`;
    let m = managers.get(key);
    if (!m) {
        m = new TaskSessionManager(workspaceRoot, source);
        managers.set(key, m);
    }
    return m;
}
/** Prefer existing active session id across all sources for the workspace. */
async function resolveSharedTaskSessionId(workspaceRoot, source) {
    const active = await (0, taskSession_js_1.getActiveTaskSession)(workspaceRoot);
    if (active) {
        return active.id;
    }
    const session = await getTaskSessionManager(workspaceRoot, source).ensureActive();
    return session.id;
}
