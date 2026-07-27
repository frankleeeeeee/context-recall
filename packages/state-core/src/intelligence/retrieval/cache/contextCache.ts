/**
 * Soft retrieval cache — fingerprint + TTL (优化.md cache/ + 调整 6).
 */
import * as fs from 'node:fs/promises';
import * as path from 'node:path';
import type { ContextPackage, RetrievalRequest } from '../types.js';
import { retrievalCacheDir } from '../paths.js';
import { writeJsonFile, readJsonFile } from '../../dimensions/io.js';
import { buildContextFingerprint, fingerprintHash } from './contextFingerprint.js';

const memory = new Map<string, { at: number; pkg: ContextPackage }>();
const TTL_MS = 60_000;

export { buildContextFingerprint, fingerprintHash } from './contextFingerprint.js';

export async function cacheKey(workspaceRoot: string, request: RetrievalRequest): Promise<string> {
  const fp = await buildContextFingerprint(workspaceRoot, request);
  return fingerprintHash(fp);
}

export async function readCachedPackage(
  workspaceRoot: string,
  request: RetrievalRequest,
): Promise<ContextPackage | null> {
  if (request.bypassCache) {
    return null;
  }
  const key = await cacheKey(workspaceRoot, request);
  const mem = memory.get(key);
  if (mem && Date.now() - mem.at < TTL_MS) {
    return mem.pkg;
  }
  try {
    const file = path.join(retrievalCacheDir(workspaceRoot), `${key}.json`);
    const raw = await readJsonFile<ContextPackage & { cached_at?: string }>(file);
    if (!raw?.schema) {
      return null;
    }
    const at = raw.cached_at ? Date.parse(raw.cached_at) : 0;
    if (!Number.isFinite(at) || Date.now() - at > TTL_MS) {
      return null;
    }
    memory.set(key, { at, pkg: raw });
    return raw;
  } catch {
    return null;
  }
}

export async function writeCachedPackage(
  workspaceRoot: string,
  request: RetrievalRequest,
  pkg: ContextPackage,
): Promise<void> {
  const key = await cacheKey(workspaceRoot, request);
  memory.set(key, { at: Date.now(), pkg });
  try {
    await writeJsonFile(path.join(retrievalCacheDir(workspaceRoot), `${key}.json`), {
      ...pkg,
      cached_at: new Date().toISOString(),
    });
  } catch {
    /* best-effort */
  }
}

export async function clearRetrievalCache(workspaceRoot: string): Promise<void> {
  memory.clear();
  try {
    const dir = retrievalCacheDir(workspaceRoot);
    const files = await fs.readdir(dir);
    await Promise.all(
      files.filter((f) => f.endsWith('.json')).map((f) => fs.unlink(path.join(dir, f)).catch(() => undefined)),
    );
  } catch {
    /* empty */
  }
}
