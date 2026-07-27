/**
 * State Retriever — project-state.json domains (V1 §7.4).
 */
import { readProjectState } from '../../decision-evolution/stateAnalyzer.js';
import { domainLabel } from '../../decision-evolution/fingerprint.js';
import type { ProjectContext, RetrievedItem } from '../types.js';

export async function retrieveStateItems(
  workspaceRoot: string,
  ctx: ProjectContext,
): Promise<RetrievedItem[]> {
  const state = await readProjectState(workspaceRoot);
  if (!state) {
    return [];
  }

  const items: RetrievedItem[] = [];
  const domains = Object.keys(state.domains ?? {});
  for (const domain of domains) {
    if (ctx.domains.length && !ctx.domains.includes(domain) && ctx.risk !== 'high') {
      // still show top-level fingerprint when few domains
      if (domains.length > 4) {
        continue;
      }
    }
    const val = state.domains[domain as keyof typeof state.domains];
    const label = domainLabel(val ?? null);
    items.push({
      id: `state_${domain}`,
      type: 'state',
      title: `${domain}: ${label}`,
      body: typeof val === 'object' && val ? JSON.stringify(val) : String(label),
      domain,
      importance: domain === 'database' || domain === 'authentication' ? 20 : 10,
      at: state.updated_at,
      why_included: 'current project-state fact',
      meta: { fingerprint: state.fingerprint },
    });
  }

  if (state.signals?.length) {
    items.push({
      id: 'state_signals',
      type: 'state',
      title: 'State signals',
      body: state.signals.slice(0, 12).join(', '),
      why_included: 'project-state signals',
    });
  }

  return items.slice(0, 16);
}
