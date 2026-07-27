import { domainLabel } from './fingerprint.js';
import type { PendingDecisionSummary, StateTransitionEvent } from './types.js';

/**
 * Rule-based pending decision summary.
 * LLM may polish Explain/Summarize only — never decide (优化.md Step 6).
 */
export function generatePendingSummary(event: StateTransitionEvent): PendingDecisionSummary {
  const before = domainLabel(event.before);
  const after = domainLabel(event.after);
  const domain = event.domain;

  const decision =
    before === 'none'
      ? `Adopt ${after} for ${domain}`
      : after === 'none'
        ? `Remove ${before} from ${domain}`
        : `Migrate ${domain}: ${before} → ${after}`;

  const possibleWhy =
    domain === 'database'
      ? 'Support scalability, concurrency, or operational requirements'
      : domain === 'authentication'
        ? 'Align auth model with security or product requirements'
        : domain === 'cache'
          ? 'Improve latency or reduce backend load'
          : domain === 'deployment'
            ? 'Stabilize delivery or runtime packaging'
            : domain === 'dependency'
              ? 'Update toolchain or library surface'
              : 'Architectural state change observed in the workspace';

  const alternatives =
    before !== 'none' && after !== 'none' ? [before, 'keep previous approach'] : before !== 'none' ? [before] : [];

  const tradeoffs =
    domain === 'database'
      ? ['Migration effort', 'Operational complexity']
      : domain === 'authentication'
        ? ['Session/token migration', 'Client compatibility']
        : ['Regression risk', 'Documentation drift'];

  const impact = [
    domain,
    ...event.affectedFiles.slice(0, 4).map((f) => f.replace(/\\/g, '/')),
  ];

  return {
    decision,
    possibleWhy,
    alternatives,
    tradeoffs,
    impact,
  };
}

/**
 * Optional LLM polish — facts already fixed; model only Explains / Summarizes.
 * Uses ask_enhance module when enabled; never invents a decision.
 */
export async function enhancePendingSummaryWithAi(
  workspaceRoot: string,
  event: StateTransitionEvent,
  base: PendingDecisionSummary,
): Promise<PendingDecisionSummary & { llm_enhanced?: boolean }> {
  try {
    const { aiGenerate } = await import('../../ai/runtime.js');
    const before = domainLabel(event.before);
    const after = domainLabel(event.after);
    const prompt = [
      'Based on this confirmed project state transition, polish the summary.',
      'Do NOT invent a new decision. Do NOT claim authority. Only explain/summarize.',
      '',
      `Domain: ${event.domain}`,
      `Before: ${before}`,
      `After: ${after}`,
      `Affected files: ${event.affectedFiles.slice(0, 8).join(', ') || '(none)'}`,
      '',
      'Current draft:',
      `Decision: ${base.decision}`,
      `Possible Why: ${base.possibleWhy}`,
      `Alternatives: ${base.alternatives.join('; ') || '(none)'}`,
      `Tradeoffs: ${base.tradeoffs.join('; ') || '(none)'}`,
      '',
      'Return JSON only:',
      '{"decision":"...","possibleWhy":"...","alternatives":["..."],"tradeoffs":["..."]}',
    ].join('\n');

    const out = await aiGenerate(
      workspaceRoot,
      'ask_enhance',
      prompt,
      `pending:${event.id}:${event.domain}`,
    );
    if (!out?.text) {
      return base;
    }
    const jsonMatch = out.text.match(/\{[\s\S]*\}/);
    if (!jsonMatch) {
      return { ...base, possibleWhy: out.text.trim().slice(0, 400) || base.possibleWhy, llm_enhanced: true };
    }
    const parsed = JSON.parse(jsonMatch[0]) as Partial<PendingDecisionSummary>;
    return {
      decision: typeof parsed.decision === 'string' && parsed.decision.trim() ? parsed.decision.trim() : base.decision,
      possibleWhy:
        typeof parsed.possibleWhy === 'string' && parsed.possibleWhy.trim()
          ? parsed.possibleWhy.trim()
          : base.possibleWhy,
      alternatives: Array.isArray(parsed.alternatives)
        ? parsed.alternatives.map(String).filter(Boolean)
        : base.alternatives,
      tradeoffs: Array.isArray(parsed.tradeoffs)
        ? parsed.tradeoffs.map(String).filter(Boolean)
        : base.tradeoffs,
      impact: base.impact,
      llm_enhanced: true,
    };
  } catch {
    return base;
  }
}
