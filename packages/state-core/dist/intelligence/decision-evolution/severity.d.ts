/**
 * Severity routing helpers — delegates scoring to Severity Engine.
 * Kept for backward-compatible imports.
 */
import type { EvolutionDomain, StateTransitionEvent } from './types.js';
import type { DecisionSeverity } from './types.js';
export type { DecisionSeverity };
export interface SeverityOptions {
    largeDeletion?: boolean;
    userIntentText?: string;
    aiDriven?: boolean;
    moduleCount?: number;
}
/** @deprecated Prefer scoreDecisionSeverity via Candidate → Severity Engine. */
export declare function resolveDecisionSeverity(event: StateTransitionEvent, opts?: SeverityOptions): DecisionSeverity;
export declare function shouldSurfacePending(severity: DecisionSeverity): boolean;
export declare function severityRank(severity: DecisionSeverity): number;
export declare function actionVerbForAccept(): string;
export type { EvolutionDomain };
//# sourceMappingURL=severity.d.ts.map