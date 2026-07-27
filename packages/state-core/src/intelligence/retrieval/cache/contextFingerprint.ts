/**
 * Context fingerprint — cache key beyond TTL (优化.md 调整 6).
 */
import * as crypto from 'node:crypto';
import { execFile } from 'node:child_process';
import { promisify } from 'node:util';
import type { RetrievalRequest } from '../types.js';

const execFileAsync = promisify(execFile);

export async function resolveGitHead(workspaceRoot: string): Promise<string | undefined> {
  try {
    const { stdout } = await execFileAsync(
      'git',
      ['-C', workspaceRoot, 'rev-parse', '--short', 'HEAD'],
      { timeout: 2000 },
    );
    const hash = stdout.trim();
    return hash || undefined;
  } catch {
    return undefined;
  }
}

export async function buildContextFingerprint(
  workspaceRoot: string,
  request: RetrievalRequest,
): Promise<Omit<import('../types.js').ContextFingerprintInfo, 'hash'>> {
  const files = [
    ...new Set(
      [...(request.taskContext?.files ?? []), ...(request.taskContext?.changedFiles ?? [])].map(
        (f) => f.replace(/\\/g, '/'),
      ),
    ),
  ].sort();

  return {
    files,
    git_hash: await resolveGitHead(workspaceRoot),
    task: request.taskContext?.text?.trim() || undefined,
    intent: request.intent,
    mode: request.mode ?? 'context',
  };
}

export function fingerprintHash(
  fp: Omit<import('../types.js').ContextFingerprintInfo, 'hash'>,
): string {
  return crypto.createHash('sha1').update(JSON.stringify(fp)).digest('hex').slice(0, 16);
}
