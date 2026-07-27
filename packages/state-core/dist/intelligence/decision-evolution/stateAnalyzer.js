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
exports.buildProjectState = buildProjectState;
exports.readProjectState = readProjectState;
exports.writeProjectState = writeProjectState;
exports.domainKey = domainKey;
const fs = __importStar(require("node:fs/promises"));
const path = __importStar(require("node:path"));
const io_js_1 = require("../dimensions/io.js");
const paths_js_1 = require("./paths.js");
const fingerprint_js_1 = require("./fingerprint.js");
const types_js_1 = require("./types.js");
async function readJsonSafe(filePath) {
    try {
        const text = await fs.readFile(filePath, 'utf8');
        return JSON.parse(text);
    }
    catch {
        return null;
    }
}
async function fileExists(filePath) {
    try {
        await fs.access(filePath);
        return true;
    }
    catch {
        return false;
    }
}
function detectDbFromDeps(deps) {
    const keys = Object.keys(deps).map((k) => k.toLowerCase());
    const joined = keys.join(' ');
    if (joined.includes('pg') || joined.includes('postgres') || joined.includes('@prisma/client')) {
        const orm = joined.includes('prisma') ? 'prisma' : joined.includes('drizzle') ? 'drizzle' : undefined;
        return { type: 'postgresql', ...(orm ? { orm } : {}) };
    }
    if (joined.includes('mysql') || joined.includes('mariadb')) {
        return { type: 'mysql' };
    }
    if (joined.includes('mongodb') || joined.includes('mongoose')) {
        return { type: 'mongodb' };
    }
    if (joined.includes('sqlite') || joined.includes('better-sqlite')) {
        return { type: 'sqlite' };
    }
    return null;
}
function detectAuthFromDeps(deps) {
    const joined = Object.keys(deps).map((k) => k.toLowerCase()).join(' ');
    if (joined.includes('passport') || joined.includes('jsonwebtoken') || joined.includes('jose')) {
        return { type: 'jwt' };
    }
    if (joined.includes('next-auth') || joined.includes('@auth/')) {
        return { type: 'oauth' };
    }
    if (joined.includes('clerk') || joined.includes('auth0') || joined.includes('supabase')) {
        return { type: 'managed-auth' };
    }
    return null;
}
function detectCacheFromDeps(deps) {
    const joined = Object.keys(deps).map((k) => k.toLowerCase()).join(' ');
    if (joined.includes('redis') || joined.includes('ioredis')) {
        return { type: 'redis' };
    }
    if (joined.includes('memcached')) {
        return { type: 'memcached' };
    }
    return null;
}
/** Build architectural project-state snapshot from workspace signals (no LLM). */
async function buildProjectState(workspaceRoot) {
    const root = path.resolve(workspaceRoot);
    const domains = {};
    const signals = [];
    const source_files = [];
    const pkgPath = path.join(root, 'package.json');
    const pkg = await readJsonSafe(pkgPath);
    const deps = {
        ...(pkg?.dependencies ?? {}),
        ...(pkg?.devDependencies ?? {}),
    };
    if (pkg) {
        source_files.push('package.json');
        const db = detectDbFromDeps(deps);
        if (db) {
            domains.database = db;
            signals.push(`deps:database:${db.type}`);
        }
        const auth = detectAuthFromDeps(deps);
        if (auth) {
            domains.authentication = auth;
            signals.push(`deps:auth:${auth.type}`);
        }
        const cache = detectCacheFromDeps(deps);
        if (cache) {
            domains.cache = cache;
            signals.push(`deps:cache:${cache.type}`);
        }
        const depCount = Object.keys(deps).length;
        if (depCount > 0) {
            domains.dependency = { type: `npm:${depCount}` };
            signals.push(`deps:count:${depCount}`);
        }
    }
    const prismaSchema = path.join(root, 'prisma', 'schema.prisma');
    if (await fileExists(prismaSchema)) {
        source_files.push('prisma/schema.prisma');
        try {
            const text = await fs.readFile(prismaSchema, 'utf8');
            const provider = text.match(/provider\s*=\s*"([^"]+)"/)?.[1];
            if (provider) {
                domains.database = {
                    type: provider,
                    orm: 'prisma',
                    ...(domains.database ?? {}),
                };
                signals.push(`prisma:provider:${provider}`);
            }
        }
        catch {
            /* ignore */
        }
    }
    for (const rel of ['docker-compose.yml', 'docker-compose.yaml', 'Dockerfile']) {
        if (await fileExists(path.join(root, rel))) {
            source_files.push(rel);
            domains.deployment = { type: 'container' };
            signals.push(`deploy:${rel}`);
            break;
        }
    }
    for (const rel of ['.env.example', 'tsconfig.json', 'vite.config.ts', 'next.config.js', 'next.config.mjs']) {
        if (await fileExists(path.join(root, rel))) {
            source_files.push(rel);
            domains.config = { type: path.basename(rel) };
            signals.push(`config:${rel}`);
            break;
        }
    }
    // UI presence is tracked but scores 0 — never alone creates pending.
    for (const rel of ['src', 'app', 'pages', 'components']) {
        if (await fileExists(path.join(root, rel))) {
            domains.ui = { type: rel };
            signals.push(`ui:${rel}`);
            break;
        }
    }
    const updated_at = new Date().toISOString();
    const package_deps = Object.keys(deps).sort();
    return {
        schema: types_js_1.PROJECT_STATE_SCHEMA,
        updated_at,
        fingerprint: (0, fingerprint_js_1.fingerprintDomains)(domains),
        domains,
        signals,
        source_files,
        package_deps,
    };
}
async function readProjectState(workspaceRoot) {
    const raw = await (0, io_js_1.readJsonFile)((0, paths_js_1.projectStatePath)(workspaceRoot));
    if (raw?.schema === types_js_1.PROJECT_STATE_SCHEMA && raw.fingerprint) {
        return raw;
    }
    return null;
}
async function writeProjectState(workspaceRoot, state) {
    await (0, io_js_1.writeJsonFile)((0, paths_js_1.projectStatePath)(workspaceRoot), state);
}
/** Domain value as stable comparable string. */
function domainKey(domain, value) {
    if (!value) {
        return 'none';
    }
    if (typeof value.type === 'string') {
        return value.type;
    }
    return JSON.stringify(value);
}
