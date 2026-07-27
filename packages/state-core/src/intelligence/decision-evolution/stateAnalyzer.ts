import * as fs from 'node:fs/promises';
import * as path from 'node:path';
import { readJsonFile, writeJsonFile } from '../dimensions/io.js';
import { projectStatePath } from './paths.js';
import { fingerprintDomains } from './fingerprint.js';
import type {
  DomainStateValue,
  EvolutionDomain,
  ProjectStateSnapshot,
} from './types.js';
import { PROJECT_STATE_SCHEMA } from './types.js';

async function readJsonSafe(filePath: string): Promise<Record<string, unknown> | null> {
  try {
    const text = await fs.readFile(filePath, 'utf8');
    return JSON.parse(text) as Record<string, unknown>;
  } catch {
    return null;
  }
}

async function fileExists(filePath: string): Promise<boolean> {
  try {
    await fs.access(filePath);
    return true;
  } catch {
    return false;
  }
}

function detectDbFromDeps(deps: Record<string, string>): DomainStateValue | null {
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

function detectAuthFromDeps(deps: Record<string, string>): DomainStateValue | null {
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

function detectCacheFromDeps(deps: Record<string, string>): DomainStateValue | null {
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
export async function buildProjectState(workspaceRoot: string): Promise<ProjectStateSnapshot> {
  const root = path.resolve(workspaceRoot);
  const domains: ProjectStateSnapshot['domains'] = {};
  const signals: string[] = [];
  const source_files: string[] = [];

  const pkgPath = path.join(root, 'package.json');
  const pkg = await readJsonSafe(pkgPath);
  const deps: Record<string, string> = {
    ...((pkg?.dependencies as Record<string, string>) ?? {}),
    ...((pkg?.devDependencies as Record<string, string>) ?? {}),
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
    } catch {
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
    schema: PROJECT_STATE_SCHEMA,
    updated_at,
    fingerprint: fingerprintDomains(domains),
    domains,
    signals,
    source_files,
    package_deps,
  };
}

export async function readProjectState(workspaceRoot: string): Promise<ProjectStateSnapshot | null> {
  const raw = await readJsonFile<ProjectStateSnapshot>(projectStatePath(workspaceRoot));
  if (raw?.schema === PROJECT_STATE_SCHEMA && raw.fingerprint) {
    return raw;
  }
  return null;
}

export async function writeProjectState(
  workspaceRoot: string,
  state: ProjectStateSnapshot,
): Promise<void> {
  await writeJsonFile(projectStatePath(workspaceRoot), state);
}

/** Domain value as stable comparable string. */
export function domainKey(
  domain: EvolutionDomain,
  value: DomainStateValue | undefined,
): string {
  if (!value) {
    return 'none';
  }
  if (typeof value.type === 'string') {
    return value.type;
  }
  return JSON.stringify(value);
}
