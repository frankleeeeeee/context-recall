import * as vscode from 'vscode';
import { domainLabel } from './decisionReviewShared.js';

export interface DecisionReviewListItem {
  id: string;
  title: string;
  domain: string;
  severity: 'NORMAL' | 'HIGH' | 'CRITICAL';
  confidence: number;
  before: string;
  after: string;
  why: string;
  affectedFiles: string[];
  alternatives: string[];
  tradeoffs: string[];
  /** Evidence lines — why system thinks this may be a decision */
  evidence?: string[];
}

export interface SidebarDecisionReviewPanel {
  count: number;
  /** HIGH + CRITICAL — drives badge */
  highOrCritical: number;
  criticalCount: number;
  items: DecisionReviewListItem[];
}

export const EMPTY_DECISION_REVIEW: SidebarDecisionReviewPanel = {
  count: 0,
  highOrCritical: 0,
  criticalCount: 0,
  items: [],
};

export interface DecisionReviewOverlay {
  kind: 'decision-review';
  title: string;
  subtitle?: string;
  pending: DecisionReviewListItem;
}

const promptedCriticalIds = new Set<string>();

export async function buildSidebarDecisionReviewPanel(
  folder: vscode.WorkspaceFolder,
): Promise<SidebarDecisionReviewPanel> {
  const { inspectPendingDecisions, formatEvidenceLines } = await import('@contora/state-core');
  const result = await inspectPendingDecisions(folder.uri.fsPath, 'waiting_review');
  const items: DecisionReviewListItem[] = result.pending
    .filter((p) => p.severity !== 'LOW')
    .map((p) => ({
      id: p.id,
      title: p.generatedSummary.decision,
      domain: p.domain,
      severity: (p.severity === 'CRITICAL' || p.severity === 'HIGH' ? p.severity : 'NORMAL') as
        | 'NORMAL'
        | 'HIGH'
        | 'CRITICAL',
      confidence: p.confidence,
      before: domainLabel(p.before),
      after: domainLabel(p.after),
      why: p.generatedSummary.possibleWhy,
      affectedFiles: p.affectedFiles.slice(0, 8),
      alternatives: p.generatedSummary.alternatives,
      tradeoffs: p.generatedSummary.tradeoffs,
      evidence: p.evidence ? formatEvidenceLines(p.evidence as Parameters<typeof formatEvidenceLines>[0]) : undefined,
    }));

  return {
    count: items.length,
    highOrCritical: items.filter((i) => i.severity === 'HIGH' || i.severity === 'CRITICAL').length,
    criticalCount: items.filter((i) => i.severity === 'CRITICAL').length,
    items,
  };
}

export function toDecisionReviewOverlay(item: DecisionReviewListItem): DecisionReviewOverlay {
  return {
    kind: 'decision-review',
    title: item.title,
    subtitle: `${item.domain} · ${item.severity} · ${Math.round(item.confidence * 100)}% confidence`,
    pending: item,
  };
}

/** Run detect + refresh panel data. */
export async function runDecisionEvolutionDetectIde(
  root: string,
): Promise<{ pendingCreated: number; critical: DecisionReviewListItem[] }> {
  const { runDecisionEvolutionDetect, inspectPendingDecisions, formatEvidenceLines } = await import(
    '@contora/state-core'
  );
  await runDecisionEvolutionDetect(root, { source: 'ide', enhanceWithAi: true });
  const waiting = await inspectPendingDecisions(root, 'waiting_review');
  const critical = waiting.pending
    .filter((p) => p.severity === 'CRITICAL')
    .map((p) => ({
      id: p.id,
      title: p.generatedSummary.decision,
      domain: p.domain,
      severity: 'CRITICAL' as const,
      confidence: p.confidence,
      before: domainLabel(p.before),
      after: domainLabel(p.after),
      why: p.generatedSummary.possibleWhy,
      affectedFiles: p.affectedFiles.slice(0, 8),
      alternatives: p.generatedSummary.alternatives,
      tradeoffs: p.generatedSummary.tradeoffs,
      evidence: p.evidence
        ? formatEvidenceLines(p.evidence as Parameters<typeof formatEvidenceLines>[0])
        : undefined,
    }));
  return { pendingCreated: waiting.count, critical };
}

/**
 * CRITICAL only — modal prompt. Does not auto-accept.
 * [Review] opens detail · [Later] dismisses for this session.
 */
export async function promptCriticalDecisionReview(
  items: DecisionReviewListItem[],
  onReview: (id: string) => void | Promise<void>,
): Promise<void> {
  for (const item of items) {
    if (promptedCriticalIds.has(item.id)) {
      continue;
    }
    promptedCriticalIds.add(item.id);
    const choice = await vscode.window.showWarningMessage(
      `⚠ Critical Project Decision\n\n${item.before} → ${item.after}\n\nThis change may alter project architecture.\n\nSave it as project decision history?\n(Later does not undo your code changes.)`,
      { modal: true },
      'Review Now',
      'Later',
    );
    if (choice === 'Review Now') {
      await onReview(item.id);
    }
  }
}

export async function acceptDecisionFromIde(
  root: string,
  pendingId: string,
  edits?: { decision?: string; why?: string },
): Promise<string> {
  const { acceptPendingDecision } = await import('@contora/state-core');
  const result = await acceptPendingDecision(root, {
    pending_id: pendingId,
    decision: edits?.decision,
    why: edits?.why,
    source: 'ide',
  });
  return result.decision_id;
}

export async function ignoreDecisionFromIde(root: string, pendingId: string): Promise<boolean> {
  const { ignorePendingDecision } = await import('@contora/state-core');
  const result = await ignorePendingDecision(root, pendingId);
  return !!result;
}

/** Edit flow — collect overrides then Accept Decision. */
export async function editThenAcceptDecisionFromIde(
  root: string,
  item: DecisionReviewListItem,
): Promise<string | undefined> {
  const decision = await vscode.window.showInputBox({
    title: 'Edit Decision',
    prompt: 'Decision statement (Reasoning State — not a Git commit)',
    value: item.title,
    ignoreFocusOut: true,
  });
  if (decision === undefined) {
    return undefined;
  }
  const why = await vscode.window.showInputBox({
    title: 'Edit Why',
    prompt: 'Why did the project state change?',
    value: item.why,
    ignoreFocusOut: true,
  });
  if (why === undefined) {
    return undefined;
  }
  return acceptDecisionFromIde(root, item.id, {
    decision: decision.trim() || item.title,
    why: why.trim() || item.why,
  });
}
