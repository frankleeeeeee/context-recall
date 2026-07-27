/**
 * Decision Candidate Generator — Rule First (优化.md V1).
 * Answers: "这次变化有没有可能代表一个项目决策？"
 *
 * CandidateScore =
 *   StateTransition + ArchitecturePattern + Dependency + Impact + HistoricalConflict
 */
import { domainLabel } from '../fingerprint.js';
import type { EvolutionDomain, StateTransitionEvent } from '../types.js';
import {
  detectAddedCoreDeps,
  detectArchitecturePatterns,
  scoreDependencySignals,
} from './architecturePattern.js';
import { scoreImpactRadius, resolveImpactModuleHint } from './impactRadius.js';
import { scoreHistoricalConflict } from './historicalConflict.js';
import { STATE_TRANSITION_POINTS, normalizeCandidateScore, tierFromCandidateScore } from './candidateScore.js';
import type {
  CandidateGenerationContext,
  CandidateReason,
  CandidateScoreBreakdown,
  DecisionCandidate,
} from './types.js';
import { DECISION_CANDIDATE_SCHEMA } from './types.js';
import { buildDecisionEvidence } from '../evidence/evidenceBuilder.js';
import { readImpactGraph } from '../../dimensions/impactGraph.js';
import { readProjectState } from '../stateAnalyzer.js';
import * as fs from 'node:fs/promises';
import * as path from 'node:path';

function makeId(domain: string): string {
  return `cand_${domain}_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 5)}`;
}

function resolveDomain(
  transition: StateTransitionEvent | undefined,
  patternDomain?: EvolutionDomain,
): EvolutionDomain {
  if (transition?.domain && transition.domain !== 'other') {
    return transition.domain;
  }
  return patternDomain ?? transition?.domain ?? 'other';
}

async function readPackageDeps(workspaceRoot: string): Promise<Record<string, string>> {
  try {
    const text = await fs.readFile(path.join(workspaceRoot, 'package.json'), 'utf8');
    const pkg = JSON.parse(text) as {
      dependencies?: Record<string, string>;
      devDependencies?: Record<string, string>;
    };
    return { ...(pkg.dependencies ?? {}), ...(pkg.devDependencies ?? {}) };
  } catch {
    return {};
  }
}

export async function generateDecisionCandidates(
  transitions: StateTransitionEvent[],
  ctx: CandidateGenerationContext,
): Promise<DecisionCandidate[]> {
  const files =
    ctx.affectedFiles.length > 0
      ? ctx.affectedFiles
      : [...new Set(transitions.flatMap((t) => t.affectedFiles))];

  const pattern = detectArchitecturePatterns(files);
  const projectState = await readProjectState(ctx.workspaceRoot).catch(() => null);
  const signals = [
    ...(projectState?.signals ?? []),
    ...(ctx.dependencySignals ?? []),
  ];
  const currentDeps = ctx.addedCoreDeps?.length
    ? await readPackageDeps(ctx.workspaceRoot)
    : projectState?.package_deps?.length
      ? Object.fromEntries(projectState.package_deps.map((d) => [d, '*']))
      : await readPackageDeps(ctx.workspaceRoot);
  const addedCore =
    ctx.addedCoreDeps?.length
      ? ctx.addedCoreDeps
      : detectAddedCoreDeps(ctx.previousDeps, currentDeps);
  const dep = scoreDependencySignals(files, signals, addedCore);
  const impactGraph = await readImpactGraph(ctx.workspaceRoot).catch(() => null);

  const worklist: Array<StateTransitionEvent | undefined> =
    transitions.length > 0 ? transitions : pattern.points > 0 || dep.points > 0 ? [undefined] : [];

  const out: DecisionCandidate[] = [];

  for (const t of worklist) {
    const domain = resolveDomain(t, pattern.primaryDomain);
    const before = t?.before ?? null;
    const after = t?.after ?? null;
    const beforeLabel = domainLabel(before);
    const afterLabel = domainLabel(after);

    const reasons: CandidateReason[] = [];
    let statePts = 0;
    if (t && beforeLabel !== afterLabel) {
      statePts = STATE_TRANSITION_POINTS;
      reasons.push({
        code: 'state_transition',
        detail: `${domain}: ${beforeLabel} → ${afterLabel}`,
        points: statePts,
      });
    }

    const patternPts = pattern.points;
    const depPts = dep.points;
    const moduleHint = resolveImpactModuleHint(impactGraph, files, domain);
    const impact = scoreImpactRadius(files, moduleHint);
    const impactPts = impact.points;
    reasons.push(...pattern.reasons, ...dep.reasons, ...impact.reasons);

    const hist = await scoreHistoricalConflict(ctx.workspaceRoot, domain, before, after);
    reasons.push(...hist.reasons);

    const raw = {
      state_transition: statePts,
      architecture_pattern: patternPts,
      dependency: depPts,
      impact: impactPts,
      historical_conflict: hist.points,
    };
    const { total, normalized } = normalizeCandidateScore(raw);

    const breakdown: CandidateScoreBreakdown = {
      state_transition: Math.round(normalized.state_transition),
      architecture_pattern: Math.round(normalized.architecture_pattern),
      dependency: Math.round(normalized.dependency),
      impact: Math.round(normalized.impact),
      historical_conflict: Math.round(normalized.historical_conflict),
      raw_total: statePts + patternPts + depPts + impactPts + hist.points,
      total,
    };

    if (!t && breakdown.total < 40) {
      continue;
    }

    const tier = tierFromCandidateScore(breakdown.total);
    const confidence = Math.min(0.99, 0.35 + breakdown.total / 120);

    const candidate: DecisionCandidate = {
      schema: DECISION_CANDIDATE_SCHEMA,
      id: makeId(domain),
      domain,
      transition_label: `${beforeLabel} → ${afterLabel}`,
      before,
      after,
      affectedFiles: (t?.affectedFiles?.length ? t.affectedFiles : files).slice(0, 32),
      transition_id: t?.id,
      sessionId: ctx.sessionId ?? t?.sessionId,
      candidate_score: breakdown.total,
      tier,
      breakdown,
      reasons,
      confidence,
      created_at: new Date().toISOString(),
    };
    candidate.evidence = buildDecisionEvidence(candidate).evidence;
    out.push(candidate);
  }

  const best = new Map<string, DecisionCandidate>();
  for (const c of out) {
    const key = `${c.domain}|${c.transition_label}`;
    const prev = best.get(key);
    if (!prev || c.candidate_score > prev.candidate_score) {
      best.set(key, c);
    }
  }

  return [...best.values()].sort((a, b) => b.candidate_score - a.candidate_score);
}

export function shouldPromoteCandidate(tier: DecisionCandidate['tier']): boolean {
  return tier === 'candidate' || tier === 'observe';
}
