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
exports.resolveGitHead = resolveGitHead;
exports.buildContextFingerprint = buildContextFingerprint;
exports.fingerprintHash = fingerprintHash;
/**
 * Context fingerprint — cache key beyond TTL (优化.md 调整 6).
 */
const crypto = __importStar(require("node:crypto"));
const node_child_process_1 = require("node:child_process");
const node_util_1 = require("node:util");
const execFileAsync = (0, node_util_1.promisify)(node_child_process_1.execFile);
async function resolveGitHead(workspaceRoot) {
    try {
        const { stdout } = await execFileAsync('git', ['-C', workspaceRoot, 'rev-parse', '--short', 'HEAD'], { timeout: 2000 });
        const hash = stdout.trim();
        return hash || undefined;
    }
    catch {
        return undefined;
    }
}
async function buildContextFingerprint(workspaceRoot, request) {
    const files = [
        ...new Set([...(request.taskContext?.files ?? []), ...(request.taskContext?.changedFiles ?? [])].map((f) => f.replace(/\\/g, '/'))),
    ].sort();
    return {
        files,
        git_hash: await resolveGitHead(workspaceRoot),
        task: request.taskContext?.text?.trim() || undefined,
        intent: request.intent,
        mode: request.mode ?? 'context',
    };
}
function fingerprintHash(fp) {
    return crypto.createHash('sha1').update(JSON.stringify(fp)).digest('hex').slice(0, 16);
}
