import type { EvolutionDomain } from '../types.js';
import type { DecisionCandidate } from '../candidate/types.js';
import type { SeverityScoreResult } from '../candidate/types.js';
/**
 * Domain Weight (优化.md Severity 维度 1) — most important.
 */
export declare const DOMAIN_WEIGHT: Record<string, number>;
export declare function domainWeightPoints(domain: EvolutionDomain | string): number;
export declare function irreversibilityPoints(args: {
    domain: EvolutionDomain | string;
    beforeLabel: string;
    afterLabel: string;
    largeDeletion?: boolean;
    affectedFiles: string[];
}): number;
export declare function intentConfidencePoints(args: {
    userIntentText?: string;
    aiDriven?: boolean;
    domain: string;
    afterLabel: string;
}): number;
/** Uses normalized conflict component 0–100. */
export declare function historicalImportancePoints(normalizedConflict: number): number;
/**
 * FrequencyPenalty (微调 §4): same domain churned >5 times in 30 days → −20.
 * First change stays important; repeated noise should not keep alarming.
 */
export declare function frequencyPenaltyPoints(workspaceRoot: string, domain: EvolutionDomain | string, windowDays?: number, threshold?: number): Promise<{
    penalty: number;
    count: number;
}>;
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
export declare function scoreDecisionSeverityAsync(input: ScoreSeverityInput): Promise<SeverityScoreResult>;
/** Sync wrapper — no frequency lookup (penalty=0). Prefer async when workspaceRoot known. */
export declare function scoreDecisionSeverity(input: ScoreSeverityInput): SeverityScoreResult;
//# sourceMappingURL=severityEngine.d.ts.map