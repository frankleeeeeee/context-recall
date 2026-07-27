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
exports.subscribeChangeEvents = subscribeChangeEvents;
exports.publishChangeEvent = publishChangeEvent;
exports.publishChangeEvents = publishChangeEvents;
exports.parseGitNameStatus = parseGitNameStatus;
exports.publishGitWorkingTreeChanges = publishGitWorkingTreeChanges;
const changeEvent_js_1 = require("./changeEvent.js");
const taskSession_js_1 = require("./taskSession.js");
const taskSessionManager_js_1 = require("./taskSessionManager.js");
const io_js_1 = require("../dimensions/io.js");
const paths_js_1 = require("./paths.js");
/** Mirror canonical change facts under .contora/cognitive-events/ (优化.md 输入数据). */
async function mirrorChangeEventToCognitiveEvents(workspaceRoot, event) {
    await (0, io_js_1.writeJsonFile)((0, paths_js_1.cognitiveFileChangePath)(workspaceRoot, event.id), {
        type: 'file_change',
        action: event.action,
        files: [event.path],
        source: event.source,
        sessionId: event.sessionId,
        at: event.at,
    });
}
const listeners = new Set();
function subscribeChangeEvents(listener) {
    listeners.add(listener);
    return () => {
        listeners.delete(listener);
    };
}
/** Publish one file change into Task Session + notify listeners. */
async function publishChangeEvent(workspaceRoot, input) {
    const source = input.source || 'manual';
    const sessionId = input.sessionId ?? (await (0, taskSessionManager_js_1.getTaskSessionManager)(workspaceRoot, source).activeId()) ?? undefined;
    const event = (0, changeEvent_js_1.normalizeChangeEvent)({
        id: input.id,
        path: input.path,
        action: input.action,
        source,
        sessionId: sessionId ?? undefined,
        metadata: input.metadata,
    }, { sessionId: sessionId ?? undefined, source });
    const session = await (0, taskSession_js_1.recordChangeEvent)(workspaceRoot, event, { source });
    event.sessionId = session.id;
    await mirrorChangeEventToCognitiveEvents(workspaceRoot, event).catch(() => undefined);
    for (const listener of listeners) {
        try {
            await listener(event, workspaceRoot);
        }
        catch {
            /* best-effort */
        }
    }
    return event;
}
/** Batch publish (CLI git diff / MCP multi-file tool result). */
async function publishChangeEvents(workspaceRoot, inputs) {
    const out = [];
    for (const input of inputs) {
        out.push(await publishChangeEvent(workspaceRoot, input));
    }
    return out;
}
/**
 * Parse `git diff --name-status` / `git status --porcelain` style lines into publish inputs.
 * Status codes: A=create, M=modify, D=delete, R=rename.
 */
function parseGitNameStatus(text, source = 'cli') {
    const lines = text
        .split(/\r?\n/)
        .map((l) => l.trim())
        .filter(Boolean);
    const out = [];
    for (const line of lines) {
        // porcelain: XY path  OR  name-status: A\tpath  OR  R100\told\tnew
        const tab = line.includes('\t') ? line.split('\t') : null;
        if (tab && tab.length >= 2) {
            const code = tab[0].trim().charAt(0).toUpperCase();
            const filePath = (tab[tab.length - 1] ?? '').trim().replace(/\\/g, '/');
            if (!filePath) {
                continue;
            }
            const action = code === 'A' ? 'create' : code === 'D' ? 'delete' : code === 'R' ? 'rename' : 'modify';
            out.push({ path: filePath, action, source });
            continue;
        }
        const m = line.match(/^(.{2})\s+(.+)$/);
        if (m) {
            const xy = m[1];
            const filePath = m[2].replace(/\\/g, '/').trim();
            const code = xy.includes('D') ? 'D' : xy.includes('A') || xy.includes('?') ? 'A' : 'M';
            const action = code === 'A' ? 'create' : code === 'D' ? 'delete' : 'modify';
            out.push({ path: filePath, action, source });
        }
    }
    return out;
}
/** Collect working-tree changes via git and publish to Task Session. */
async function publishGitWorkingTreeChanges(workspaceRoot, source = 'cli') {
    try {
        const { execFile } = await Promise.resolve().then(() => __importStar(require('node:child_process')));
        const { promisify } = await Promise.resolve().then(() => __importStar(require('node:util')));
        const { resolve } = await Promise.resolve().then(() => __importStar(require('node:path')));
        const execFileAsync = promisify(execFile);
        const { stdout } = await execFileAsync('git', ['status', '--porcelain', '-uno'], { cwd: resolve(workspaceRoot), timeout: 12000, windowsHide: true });
        const inputs = parseGitNameStatus(String(stdout ?? ''), source);
        return publishChangeEvents(workspaceRoot, inputs);
    }
    catch {
        return [];
    }
}
