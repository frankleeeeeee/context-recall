/**
 * Lightweight decision index for Retrieval (V1 §12). Rebuilt on Demand / after Accept.
 */
import { readAllAdrRecords } from '../../../cil/eventStore.js';
import { readJsonFile, writeJsonFile } from '../../dimensions/io.js';
import { decisionIndexPath } from '../paths.js';
import type { DecisionIndexArtifact } from '../types.js';

export async function readDecisionIndex(
  workspaceRoot: string,
): Promise<DecisionIndexArtifact | null> {
  const raw = await readJsonFile<DecisionIndexArtifact>(decisionIndexPath(workspaceRoot));
  if (raw?.schema === 'retrieval_decision_index.v1') {
    return raw;
  }
  return null;
}

export async function rebuildDecisionIndex(workspaceRoot: string): Promise<DecisionIndexArtifact> {
  const adrs = await readAllAdrRecords(workspaceRoot).catch(() => []);
  const by_domain: Record<string, string[]> = {};
  const by_id: DecisionIndexArtifact['by_id'] = {};

  for (const adr of adrs) {
    if (adr.status === 'superseded' || adr.status === 'deprecated') {
      continue;
    }
    const domain =
      adr.state_transition?.domain ||
      inferDomain(`${adr.title} ${adr.reason}`) ||
      'other';
    by_domain[domain] = [...(by_domain[domain] ?? []), adr.id].slice(-32);
    by_id[adr.id] = {
      title: adr.title,
      domain,
      confidence: adr.confidence,
      freshness: adr.freshness,
    };
  }

  const artifact: DecisionIndexArtifact = {
    schema: 'retrieval_decision_index.v1',
    updated_at: new Date().toISOString(),
    by_domain,
    by_id,
  };
  await writeJsonFile(decisionIndexPath(workspaceRoot), artifact);
  return artifact;
}

export async function ensureDecisionIndex(workspaceRoot: string): Promise<DecisionIndexArtifact> {
  const existing = await readDecisionIndex(workspaceRoot);
  if (existing) {
    return existing;
  }
  return rebuildDecisionIndex(workspaceRoot);
}

function inferDomain(text: string): string | undefined {
  const t = text.toLowerCase();
  if (/postgres|sqlite|mysql|mongo|database|prisma|orm/.test(t)) {
    return 'database';
  }
  if (/auth|jwt|oauth|login/.test(t)) {
    return 'authentication';
  }
  if (/security|encrypt|tls/.test(t)) {
    return 'security';
  }
  if (/docker|k8s|deploy/.test(t)) {
    return 'deployment';
  }
  if (/cache|redis/.test(t)) {
    return 'cache';
  }
  return undefined;
}
