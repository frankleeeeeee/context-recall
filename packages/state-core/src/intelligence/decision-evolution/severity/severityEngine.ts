import * as fs from 'node:fs/promises';
import type { EvolutionDomain } from '../types.js';
import type { DecisionSeverity } from '../types.js';
import { blastRadiusPoints } from '../candidate/impactRadius.js';
import { domainLabel } from '../fingerprint.js';
import type { DecisionCandidate } from '../candidate/types.js';
import type { SeverityScoreBreakdown, SeverityScoreResult } from '../candidate/types.js';
import { decisionEventsTransitionsDir } from '../paths.js';
import type { StateTransitionEvent } from '../types.js';

/**
 * Domain Weight (优化.md Severity 维度 1) — most important.
 */
export const DOMAIN_WEIGHT: Record<string, number> = {
  security: 40,
  database: 30,
  authentication: 35,
  architecture: 35,
  api_contract: 30,
  deployment: 25,
  cache: 20,
  dependency: 15,
  config: 10,
  ui: 0,
  other: 10,
};

export function domainWeightPoints(domain: EvolutionDomain | string): number {
  return DOMAIN_WEIGHT[domain] ?? DOMAIN_WEIGHT.other ?? 10;
}

export function irreversibilityPoints(args: {
  domain: EvolutionDomain | string;
  beforeLabel: string;
  afterLabel: string;
  largeDeletion?: boolean;
  affectedFiles: string[];
}): number {
  if (args.largeDeletion) {
    return 50;
  }
  if (args.domain === 'ui' || args.affectedFiles.every((f) => /\.(css|scss|sass|less|svg)$/i.test(f))) {
    return 0;
  }
  if (args.domain === 'database') {
    return args.beforeLabel !== 'none' && args.afterLabel !== 'none' ? 30 : 25;
  }
  if (args.domain === 'authentication') {
    return 30;
  }
  if (args.domain === 'deployment') {
    return 20;
  }
  if (args.afterLabel === 'none' && args.beforeLabel !== 'none') {
    return 40;
  }
  return 10;
}

export function intentConfidencePoints(args: {
  userIntentText?: string;
  aiDriven?: boolean;
  domain: string;
  afterLabel: string;
}): number {
  const text = (args.userIntentText ?? '').toLowerCase();
  if (text) {
    const needles = [args.domain, args.afterLabel, 'postgres', 'mysql', 'auth', 'oauth', 'redis', 'docker'];
    if (needles.some((n) => n && n !== 'none' && text.includes(n.toLowerCase()))) {
      return 30;
    }
    return 20;
  }
  if (args.aiDriven) {
    return 10;
  }
  return 0;
}

/** Uses normalized conflict component 0–100. */
export function historicalImportancePoints(normalizedConflict: number): number {
  if (normalizedConflict >= 90) {
    return 30;
  }
  if (normalizedConflict >= 50) {
    return 20;
  }
  return 0;
}

/**
 * FrequencyPenalty (微调 §4): same domain churned >5 times in 30 days → −20.
 * First change stays important; repeated noise should not keep alarming.
 */
export async function frequencyPenaltyPoints(
  workspaceRoot: string,
  domain: EvolutionDomain | string,
  windowDays = 30,
  threshold = 5,
): Promise<{ penalty: number; count: number }> {
  try {
    const dir = decisionEventsTransitionsDir(workspaceRoot);
    const files = await fs.readdir(dir);
    const cutoff = Date.now() - windowDays * 24 * 60 * 60 * 1000;
    let count = 0;
    for (const f of files) {
      if (!f.endsWith('.json')) {
        continue;
      }
      try {
        const text = await fs.readFile(`${dir}/${f}`, 'utf8');
        const ev = JSON.parse(text) as StateTransitionEvent;
        if (ev.domain !== domain) {
          continue;
        }
        const ts = Date.parse(ev.timestamp);
        if (Number.isFinite(ts) && ts >= cutoff) {
          count += 1;
        }
      } catch {
        /* skip */
      }
    }
    if (count > threshold) {
      return { penalty: -20, count };
    }
    return { penalty: 0, count };
  } catch {
    return { penalty: 0, count: 0 };
  }
}

function mapSeverity(total: number): DecisionSeverity {
  if (total < 30) {
    return 'LOW';
  }
  if (total < 60) {
    return 'NORMAL';
  }
  if (total < 85) {
    return 'HIGH';
  }
  return 'CRITICAL';
}

export interface ScoreSeverityInput {
  candidate: DecisionCandidate;
  moduleCount?: number;
  userIntentText?: string;
  aiDriven?: boolean;
  largeDeletion?: boolean;
  workspaceRoot?: string;
}

/**
 * Severity = Domain + BlastRadius + Irreversibility + Intent + Historical + FrequencyPenalty
 * LOW 0-30 · NORMAL 30-60 · HIGH 60-85 · CRITICAL 85+
 */
export async function scoreDecisionSeverityAsync(
  input: ScoreSeverityInput,
): Promise<SeverityScoreResult> {
  const { candidate } = input;
  const beforeLabel = domainLabel(candidate.before);
  const afterLabel = domainLabel(candidate.after);
  const reasons: string[] = [];

  const domain = domainWeightPoints(candidate.domain);
  reasons.push(`domain_weight(${candidate.domain})=${domain}`);

  const modules =
    input.moduleCount ??
    Math.max(
      1,
      new Set(
        candidate.affectedFiles.map((f) => f.replace(/\\/g, '/').split('/')[0] ?? f),
      ).size,
    );
  const blast = blastRadiusPoints(modules);
  reasons.push(`blast_radius(modules=${modules})=${blast}`);

  const irrev = irreversibilityPoints({
    domain: candidate.domain,
    beforeLabel,
    afterLabel,
    largeDeletion: input.largeDeletion,
    affectedFiles: candidate.affectedFiles,
  });
  reasons.push(`irreversibility=${irrev}`);

  const intent = intentConfidencePoints({
    userIntentText: input.userIntentText,
    aiDriven: input.aiDriven,
    domain: candidate.domain,
    afterLabel,
  });
  reasons.push(`intent_confidence=${intent}`);

  const hist = historicalImportancePoints(candidate.breakdown.historical_conflict);
  reasons.push(`historical_importance=${hist}`);

  let frequency_penalty = 0;
  if (input.workspaceRoot) {
    const freq = await frequencyPenaltyPoints(input.workspaceRoot, candidate.domain);
    frequency_penalty = freq.penalty;
    if (freq.count > 0) {
      reasons.push(`frequency(count=${freq.count},30d)=${frequency_penalty}`);
    }
  }

  const total = Math.max(
    0,
    domain + blast + irrev + intent + hist + frequency_penalty,
  );

  const breakdown: SeverityScoreBreakdown = {
    domain_weight: domain,
    blast_radius: blast,
    irreversibility: irrev,
    intent_confidence: intent,
    historical_importance: hist,
    frequency_penalty,
    total,
  };

  return {
    severity: mapSeverity(breakdown.total),
    score: breakdown.total,
    breakdown,
    reasons,
  };
}

/** Sync wrapper — no frequency lookup (penalty=0). Prefer async when workspaceRoot known. */
export function scoreDecisionSeverity(input: ScoreSeverityInput): SeverityScoreResult {
  const { candidate } = input;
  const beforeLabel = domainLabel(candidate.before);
  const afterLabel = domainLabel(candidate.after);
  const reasons: string[] = [];

  const domain = domainWeightPoints(candidate.domain);
  reasons.push(`domain_weight(${candidate.domain})=${domain}`);

  const modules =
    input.moduleCount ??
    Math.max(
      1,
      new Set(
        candidate.affectedFiles.map((f) => f.replace(/\\/g, '/').split('/')[0] ?? f),
      ).size,
    );
  const blast = blastRadiusPoints(modules);
  reasons.push(`blast_radius(modules=${modules})=${blast}`);

  const irrev = irreversibilityPoints({
    domain: candidate.domain,
    beforeLabel,
    afterLabel,
    largeDeletion: input.largeDeletion,
    affectedFiles: candidate.affectedFiles,
  });
  reasons.push(`irreversibility=${irrev}`);

  const intent = intentConfidencePoints({
    userIntentText: input.userIntentText,
    aiDriven: input.aiDriven,
    domain: candidate.domain,
    afterLabel,
  });
  reasons.push(`intent_confidence=${intent}`);

  const hist = historicalImportancePoints(candidate.breakdown.historical_conflict);
  reasons.push(`historical_importance=${hist}`);

  const total = domain + blast + irrev + intent + hist;
  const breakdown: SeverityScoreBreakdown = {
    domain_weight: domain,
    blast_radius: blast,
    irreversibility: irrev,
    intent_confidence: intent,
    historical_importance: hist,
    frequency_penalty: 0,
    total,
  };

  return {
    severity: mapSeverity(breakdown.total),
    score: breakdown.total,
    breakdown,
    reasons,
  };
}
