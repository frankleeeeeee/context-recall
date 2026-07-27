import { readAllAdrRecords } from '../../../cil/eventStore.js';
import { domainLabel } from '../fingerprint.js';
import type { DomainStateValue, EvolutionDomain } from '../types.js';
import type { CandidateReason } from './types.js';

function tokens(text: string): string[] {
  return text
    .toLowerCase()
    .replace(/[^\w]+/g, ' ')
    .split(/\s+/)
    .filter((t) => t.length > 2);
}

/**
 * Historical decision conflict (优化.md 第五层) — Contorium differentiator.
 * +50 when a new transition contradicts an accepted ADR.
 */
export async function scoreHistoricalConflict(
  workspaceRoot: string,
  domain: EvolutionDomain,
  before: DomainStateValue | string | null,
  after: DomainStateValue | string | null,
): Promise<{ points: number; reasons: CandidateReason[] }> {
  const beforeLabel = domainLabel(before).toLowerCase();
  const afterLabel = domainLabel(after).toLowerCase();
  if (beforeLabel === 'none' && afterLabel === 'none') {
    return { points: 0, reasons: [] };
  }

  const adrs = await readAllAdrRecords(workspaceRoot).catch(() => []);
  const active = adrs.filter(
    (a) => a.status === 'accepted' || a.status === 'implemented' || a.status === 'proposed',
  );

  for (const adr of active) {
    const blob = `${adr.title} ${adr.reason} ${adr.alternatives.join(' ')}`.toLowerCase();
    const beforeHit =
      beforeLabel !== 'none' &&
      (blob.includes(beforeLabel) || tokens(beforeLabel).some((t) => blob.includes(t)));
    const afterHit =
      afterLabel !== 'none' &&
      (blob.includes(afterLabel) || tokens(afterLabel).some((t) => blob.includes(t)));

    // Prior decision endorsed "before", now moving away — conflict
    if (beforeHit && beforeLabel !== afterLabel) {
      const points = 50;
      return {
        points,
        reasons: [
          {
            code: 'historical_conflict',
            detail: `Conflicts with ${adr.id}: ${adr.title}`,
            points,
          },
        ],
      };
    }

    // Domain keyword overlap with strong ADR + domain transition
    const domainHints: Record<string, RegExp> = {
      database: /database|sqlite|postgres|mysql|mongo|prisma|orm/,
      authentication: /auth|jwt|oauth|session|login|passport/,
      deployment: /deploy|docker|k8s|infra|terraform/,
      cache: /cache|redis/,
    };
    const hint = domainHints[domain];
    if (hint?.test(blob) && beforeLabel !== afterLabel && beforeLabel !== 'none') {
      const points = 30;
      return {
        points,
        reasons: [
          {
            code: 'historical_conflict',
            detail: `Related historical decision ${adr.id} may be impacted`,
            points,
          },
        ],
      };
    }

    void afterHit;
  }

  return { points: 0, reasons: [] };
}
