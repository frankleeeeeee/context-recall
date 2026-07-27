/**
 * Constraint Retriever — .contora/constraints/ + soft signals from stale ADRs (V1 §7.3).
 */
import * as fs from 'node:fs/promises';
import * as path from 'node:path';
import { readJsonFile, writeJsonFile } from '../../dimensions/io.js';
import { readAllAdrRecords } from '../../../cil/eventStore.js';
import { constraintPath, constraintsDir } from '../paths.js';
import type { ProjectConstraint, ProjectContext, RetrievedItem } from '../types.js';
import { CONSTRAINT_SCHEMA } from '../types.js';

export async function listConstraints(workspaceRoot: string): Promise<ProjectConstraint[]> {
  try {
    const dir = constraintsDir(workspaceRoot);
    const files = await fs.readdir(dir);
    const out: ProjectConstraint[] = [];
    for (const f of files) {
      if (!f.endsWith('.json')) {
        continue;
      }
      const raw = await readJsonFile<ProjectConstraint>(path.join(dir, f));
      if (raw?.schema === CONSTRAINT_SCHEMA && raw.active !== false) {
        out.push(raw);
      }
    }
    return out;
  } catch {
    return [];
  }
}

export async function writeConstraint(
  workspaceRoot: string,
  constraint: ProjectConstraint,
): Promise<void> {
  await writeJsonFile(constraintPath(workspaceRoot, constraint.id), {
    ...constraint,
    schema: CONSTRAINT_SCHEMA,
    active: constraint.active !== false,
    created_at: constraint.created_at ?? new Date().toISOString(),
  });
}

export async function retrieveConstraints(
  workspaceRoot: string,
  ctx: ProjectContext,
): Promise<RetrievedItem[]> {
  const stored = await listConstraints(workspaceRoot);
  const items: RetrievedItem[] = [];

  for (const c of stored) {
    if (
      c.domain &&
      ctx.domains.length &&
      !ctx.domains.includes(c.domain) &&
      ctx.risk !== 'high' &&
      c.severity !== 'critical'
    ) {
      continue;
    }
    const importance =
      c.severity === 'critical' ? 35 : c.severity === 'high' ? 28 : c.severity === 'medium' ? 22 : 18;
    items.push({
      id: c.id,
      type: 'constraint',
      title: c.constraint,
      body: c.reason ?? c.constraint,
      domain: c.domain ?? c.scope,
      importance,
      why_included: c.domain
        ? `constraint domain ${c.domain}`
        : c.scope
          ? `constraint scope ${c.scope}`
          : 'active project constraint',
      provenance: {
        source_kind: 'constraint',
        constraint_id: c.id,
        file: `.contora/constraints/${c.id}.json`,
      },
      meta: {
        severity: c.severity ?? 'medium',
        constraint_type: c.type ?? 'other',
        scope: c.scope,
      },
    });
  }

  const adrs = await readAllAdrRecords(workspaceRoot).catch(() => []);
  for (const adr of adrs) {
    if (adr.freshness !== 'stale') {
      continue;
    }
    if (
      ctx.domains.length &&
      adr.state_transition?.domain &&
      !ctx.domains.includes(adr.state_transition.domain) &&
      ctx.risk !== 'high'
    ) {
      continue;
    }
    items.push({
      id: `stale_${adr.id}`,
      type: 'constraint',
      title: `Re-verify before relying on: ${adr.title}`,
      body: adr.reason,
      domain: adr.state_transition?.domain,
      stale: true,
      confidence: adr.confidence,
      importance: 20,
      why_included: 'lifecycle stale decision — treat as soft constraint',
      provenance: {
        source_kind: 'adr',
        decision_id: adr.id,
        file: `.contora/decisions/${adr.id}.json`,
      },
      meta: {
        severity: 'high',
        constraint_type: 'architecture',
        scope: adr.state_transition?.domain,
      },
    });
  }

  return items.slice(0, 16);
}
