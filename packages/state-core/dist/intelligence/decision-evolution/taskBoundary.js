"use strict";
var __createBinding = (this && this.__createBinding) || (Object.create ? (function(o, m, k, k2) {
    if (k2 === undefined) k2 = k;
    var desc = Object.getOwnPropertyDescriptor(m, k);
    if (!desc || ("get" in desc ? !m.__esModule : desc.writable || desc.configurable)) {
      desc = { enumerable: true, get: function() { return m[k]; } };
    }
    Object.defineProperty(o, k2, desc);
}) : (function(o, m, k, k2) {
    if (k2 === undefined) k2 = k;
    o[k2] = m[k];
}));
var __setModuleDefault = (this && this.__setModuleDefault) || (Object.create ? (function(o, v) {
    Object.defineProperty(o, "default", { enumerable: true, value: v });
}) : function(o, v) {
    o["default"] = v;
});
var __importStar = (this && this.__importStar) || (function () {
    var ownKeys = function(o) {
        ownKeys = Object.getOwnPropertyNames || function (o) {
            var ar = [];
            for (var k in o) if (Object.prototype.hasOwnProperty.call(o, k)) ar[ar.length] = k;
            return ar;
        };
        return ownKeys(o);
    };
    return function (mod) {
        if (mod && mod.__esModule) return mod;
        var result = {};
        if (mod != null) for (var k = ownKeys(mod), i = 0; i < k.length; i++) if (k[i] !== "default") __createBinding(result, mod, k[i]);
        __setModuleDefault(result, mod);
        return result;
    };
})();
Object.defineProperty(exports, "__esModule", { value: true });
exports.DEFAULT_TASK_IDLE_MS = void 0;
exports.detectTaskBoundary = detectTaskBoundary;
exports.collectTaskAffectedFiles = collectTaskAffectedFiles;
exports.taskHasLargeDeletion = taskHasLargeDeletion;
exports.ensureTaskRuntime = ensureTaskRuntime;
const fs = __importStar(require("node:fs/promises"));
const path = __importStar(require("node:path"));
const taskSession_js_1 = require("./taskSession.js");
/** 优化.md Step 3 — default idle window (ms). IDE may pass a longer value. */
exports.DEFAULT_TASK_IDLE_MS = 5000;
async function isGitWorkingTreeQuiet(workspaceRoot) {
    try {
        const { execFile } = await Promise.resolve().then(() => __importStar(require('node:child_process')));
        const { promisify } = await Promise.resolve().then(() => __importStar(require('node:util')));
        const execFileAsync = promisify(execFile);
        // Compare porcelain snapshots ~1.2s apart — quiet when no new churn lines appear
        const opts = { cwd: path.resolve(workspaceRoot), timeout: 8000, windowsHide: true };
        const a = await execFileAsync('git', ['status', '--porcelain', '-uno'], opts);
        await new Promise((r) => setTimeout(r, 1200));
        const b = await execFileAsync('git', ['status', '--porcelain', '-uno'], opts);
        return String(a.stdout ?? '') === String(b.stdout ?? '');
    }
    catch {
        return true;
    }
}
/**
 * TaskBoundaryDetector — finish task when idle + no AI op + git considered stable.
 * On finish, caller should run Decision Evolution detect.
 */
async function detectTaskBoundary(workspaceRoot, input = {}) {
    const session = await (0, taskSession_js_1.getActiveTaskSession)(workspaceRoot);
    if (!session) {
        return { finished: false, should_run_evolution: false };
    }
    const idleMs = input.idleMs ?? exports.DEFAULT_TASK_IDLE_MS;
    const last = Date.parse(session.last_activity_at);
    const idle = Number.isFinite(last) ? Date.now() - last : idleMs + 1;
    if (idle < idleMs) {
        return { finished: false, should_run_evolution: false, taskId: session.id };
    }
    if (input.aiOperationActive === true) {
        return { finished: false, should_run_evolution: false, taskId: session.id };
    }
    const gitOk = input.gitDiffStable !== undefined
        ? input.gitDiffStable
        : await isGitWorkingTreeQuiet(workspaceRoot);
    if (!gitOk) {
        return { finished: false, should_run_evolution: false, taskId: session.id };
    }
    const finished = await (0, taskSession_js_1.finishTaskSession)(workspaceRoot, 'task_boundary', session.id);
    return {
        finished: !!finished,
        reason: 'idle_and_stable',
        taskId: session.id,
        should_run_evolution: true,
    };
}
/** Collect affected paths from the most recent finished or active task. */
async function collectTaskAffectedFiles(workspaceRoot, taskId) {
    const { readTaskIndex, readTaskSession } = await Promise.resolve().then(() => __importStar(require('./taskSession.js')));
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
async function taskHasLargeDeletion(workspaceRoot, taskId) {
    const { readTaskIndex, readTaskSession } = await Promise.resolve().then(() => __importStar(require('./taskSession.js')));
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
    const moduleDeletes = deletes.filter((e) => /\/(src|packages|app|lib|modules|services)\//i.test(e.path) &&
        !/\.(test|spec|md|css|scss)$/i.test(e.path));
    return moduleDeletes.length >= 3;
}
/** Ensure runtime/tasks directory exists (optional warm-up). */
async function ensureTaskRuntime(workspaceRoot) {
    const { runtimeTasksDir } = await Promise.resolve().then(() => __importStar(require('./taskPaths.js')));
    await fs.mkdir(runtimeTasksDir(workspaceRoot), { recursive: true });
}
