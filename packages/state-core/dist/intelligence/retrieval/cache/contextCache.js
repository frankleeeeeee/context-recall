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
exports.fingerprintHash = exports.buildContextFingerprint = void 0;
exports.cacheKey = cacheKey;
exports.readCachedPackage = readCachedPackage;
exports.writeCachedPackage = writeCachedPackage;
exports.clearRetrievalCache = clearRetrievalCache;
/**
 * Soft retrieval cache — fingerprint + TTL (优化.md cache/ + 调整 6).
 */
const fs = __importStar(require("node:fs/promises"));
const path = __importStar(require("node:path"));
const paths_js_1 = require("../paths.js");
const io_js_1 = require("../../dimensions/io.js");
const contextFingerprint_js_1 = require("./contextFingerprint.js");
const memory = new Map();
const TTL_MS = 60_000;
var contextFingerprint_js_2 = require("./contextFingerprint.js");
Object.defineProperty(exports, "buildContextFingerprint", { enumerable: true, get: function () { return contextFingerprint_js_2.buildContextFingerprint; } });
Object.defineProperty(exports, "fingerprintHash", { enumerable: true, get: function () { return contextFingerprint_js_2.fingerprintHash; } });
async function cacheKey(workspaceRoot, request) {
    const fp = await (0, contextFingerprint_js_1.buildContextFingerprint)(workspaceRoot, request);
    return (0, contextFingerprint_js_1.fingerprintHash)(fp);
}
async function readCachedPackage(workspaceRoot, request) {
    if (request.bypassCache) {
        return null;
    }
    const key = await cacheKey(workspaceRoot, request);
    const mem = memory.get(key);
    if (mem && Date.now() - mem.at < TTL_MS) {
        return mem.pkg;
    }
    try {
        const file = path.join((0, paths_js_1.retrievalCacheDir)(workspaceRoot), `${key}.json`);
        const raw = await (0, io_js_1.readJsonFile)(file);
        if (!raw?.schema) {
            return null;
        }
        const at = raw.cached_at ? Date.parse(raw.cached_at) : 0;
        if (!Number.isFinite(at) || Date.now() - at > TTL_MS) {
            return null;
        }
        memory.set(key, { at, pkg: raw });
        return raw;
    }
    catch {
        return null;
    }
}
async function writeCachedPackage(workspaceRoot, request, pkg) {
    const key = await cacheKey(workspaceRoot, request);
    memory.set(key, { at: Date.now(), pkg });
    try {
        await (0, io_js_1.writeJsonFile)(path.join((0, paths_js_1.retrievalCacheDir)(workspaceRoot), `${key}.json`), {
            ...pkg,
            cached_at: new Date().toISOString(),
        });
    }
    catch {
        /* best-effort */
    }
}
async function clearRetrievalCache(workspaceRoot) {
    memory.clear();
    try {
        const dir = (0, paths_js_1.retrievalCacheDir)(workspaceRoot);
        const files = await fs.readdir(dir);
        await Promise.all(files.filter((f) => f.endsWith('.json')).map((f) => fs.unlink(path.join(dir, f)).catch(() => undefined)));
    }
    catch {
        /* empty */
    }
}
