import { generatePendingSummary, enhancePendingSummaryWithAi } from './decisionGenerator.js';
import { generateDecisionCandidates } from './candidate/candidateGenerator.js';
import { resolveImpactModuleCount } from './candidate/impactRadius.js';
import { scoreDecisionSeverityAsync } from './severity/severityEngine.js';
import type { PendingDecision, StateTransitionEvent } from './types.js';
import { PENDING_DECISION_SCHEMA } from './types.js';
import type { CandidateGenerationContext, DecisionCandidate } from './candidate/types.js';
import { shouldSurfacePending } from './severity.js';
import { writeJsonFile } from '../dimensions/io.js';
import * as path from 'node:path';
import { contoraRoot } from '../paths.js';
import { evidencePath } from './paths.js';
import { buildDecisionEvidence, formatEvidenceLines } from './evidence/evidenceBuilder.js';

function makePendingId(domain: string): string {
  return `pd_${domain}_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 5)}`;
}

export interface DetectPendingOptions extends CandidateGenerationContext {
  enhanceWithAi?: boolean;
}

async function persistObservedCandidate(
  workspaceRoot: string,
  candidate: DecisionCandidate,
  severity?: PendingDecision['severity'],
): Promise<void> {
  const dir = path.join(contoraRoot(workspaceRoot), 'lifecycle', 'observed-candidates');
  await writeJsonFile(path.join(dir, `${candidate.id}.json`), {
    ...candidate,
    severity_preview: severity,
    reasons: candidate.reasons.map((r) => r.detail),
  });
}

async function candidateToPending(
  candidate: DecisionCandidate,
  opts: DetectPendingOptions,
): Promise<PendingDecision | null> {
  if (candidate.tier === 'ignore') {
    return null;
  }

  const evidenceBundle =
    candidate.evidence && candidate.evidence.length
      ? {
          schema: 'decision_evidence.v1' as const,
          candidate_id: candidate.id,
          domain: candidate.domain,
          summary: `Candidate ${candidate.domain}: ${candidate.transition_label} (score ${candidate.candidate_score})`,
          evidence: candidate.evidence,
          created_at: candidate.created_at,
        }
      : buildDecisionEvidence({ ...candidate, evidence: undefined });
  const evidence = evidenceBundle;
  await writeJsonFile(evidencePath(opts.workspaceRoot, candidate.id), evidence).catch(() => undefined);

  const moduleCount = await resolveImpactModuleCount(
    opts.workspaceRoot,
    candidate.affectedFiles,
    candidate.domain,
  );

  const severityResult = await scoreDecisionSeverityAsync({
    candidate,
    userIntentText: opts.userIntentText,
    aiDriven: opts.aiDriven,
    largeDeletion: opts.largeDeletion,
    workspaceRoot: opts.workspaceRoot,
    moduleCount,
  });

  if (candidate.tier === 'observe' && severityResult.severity === 'LOW') {
    return null;
  }

  if (!shouldSurfacePending(severityResult.severity) && candidate.tier !== 'candidate') {
    return null;
  }

  if (severityResult.severity === 'LOW') {
    return null;
  }

  const syntheticTransition = {
    schema: 'state_transition.v1' as const,
    id: candidate.transition_id ?? `st_from_${candidate.id}`,
    type: 'state_transition' as const,
    domain: candidate.domain,
    before: candidate.before,
    after: candidate.after,
    affectedFiles: candidate.affectedFiles,
    sessionId: candidate.sessionId,
    timestamp: candidate.created_at,
    score: candidate.candidate_score,
  };

  const summary = generatePendingSummary(syntheticTransition);
  const evidenceLines = formatEvidenceLines(evidence);
  summary.possibleWhy = [summary.possibleWhy, ...evidenceLines.slice(0, 3)].filter(Boolean).join(' · ');

  return {
    schema: PENDING_DECISION_SCHEMA,
    id: makePendingId(candidate.domain),
    trigger: candidate.reasons[0]?.detail ?? `${candidate.domain} candidate`,
    domain: candidate.domain,
    confidence: candidate.confidence,
    score: candidate.candidate_score,
    severity: severityResult.severity,
    status: 'waiting_review',
    transition_id: candidate.transition_id ?? syntheticTransition.id,
    generatedSummary: summary,
    before: candidate.before,
    after: candidate.after,
    affectedFiles: candidate.affectedFiles,
    created_at: candidate.created_at,
    updated_at: candidate.created_at,
    source: opts.source,
    sessionId: opts.sessionId ?? candidate.sessionId,
    candidate_id: candidate.id,
    candidate_tier: candidate.tier,
    candidate_breakdown: candidate.breakdown,
    severity_score: severityResult.score,
    severity_breakdown: severityResult.breakdown,
    candidate_reasons: candidate.reasons.map((r) => r.detail),
    evidence,
  };
}

export async function detectPendingDecisionsAsync(
  transitions: StateTransitionEvent[],
  opts: DetectPendingOptions,
): Promise<PendingDecision[]> {
  const candidates = await generateDecisionCandidates(transitions, opts);

  for (const c of candidates.filter((x) => x.tier === 'observe')) {
    const moduleCount = await resolveImpactModuleCount(opts.workspaceRoot, c.affectedFiles, c.domain);
    const sev = await scoreDecisionSeverityAsync({
      candidate: c,
      workspaceRoot: opts.workspaceRoot,
      moduleCount,
      largeDeletion: opts.largeDeletion,
      userIntentText: opts.userIntentText,
      aiDriven: opts.aiDriven,
    });
    await persistObservedCandidate(opts.workspaceRoot, c, sev.severity).catch(() => undefined);
  }

  const pending: PendingDecision[] = [];
  for (const c of candidates) {
    if (c.tier === 'ignore') {
      continue;
    }
    const p = await candidateToPending(c, opts);
    if (p) {
      pending.push(p);
    }
  }

  if (opts.enhanceWithAi) {
    for (const p of pending) {
      const event = transitions.find((t) => t.id === p.transition_id);
      const synthetic = event ?? {
        schema: 'state_transition.v1' as const,
        id: p.transition_id,
        type: 'state_transition' as const,
        domain: p.domain,
        before: p.before,
        after: p.after,
        affectedFiles: p.affectedFiles,
        sessionId: p.sessionId,
        timestamp: p.created_at,
        score: p.score,
      };
      const enhanced = await enhancePendingSummaryWithAi(
        opts.workspaceRoot,
        synthetic,
        p.generatedSummary,
      );
      p.generatedSummary = {
        decision: enhanced.decision,
        possibleWhy: enhanced.possibleWhy,
        alternatives: enhanced.alternatives,
        tradeoffs: enhanced.tradeoffs,
        impact: enhanced.impact,
      };
    }
  }

  return pending.sort((a, b) => {
    const sev =
      (b.severity === 'CRITICAL' ? 4 : b.severity === 'HIGH' ? 3 : 2) -
      (a.severity === 'CRITICAL' ? 4 : a.severity === 'HIGH' ? 3 : 2);
    if (sev !== 0) {
      return sev;
    }
    return b.score - a.score;
  });
}

export function detectPendingDecisions(
  _transitions?: StateTransitionEvent[],
  _opts?: Omit<DetectPendingOptions, 'workspaceRoot'> & { workspaceRoot?: string },
): PendingDecision[] {
  throw new Error(
    'detectPendingDecisions is sync-only stub removed; use detectPendingDecisionsAsync(workspace transitions, opts)',
  );
}
