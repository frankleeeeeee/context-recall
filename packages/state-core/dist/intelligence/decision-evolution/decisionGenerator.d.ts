import type { PendingDecisionSummary, StateTransitionEvent } from './types.js';
/**
 * Rule-based pending decision summary.
 * LLM may polish Explain/Summarize only — never decide (优化.md Step 6).
 */
export declare function generatePendingSummary(event: StateTransitionEvent): PendingDecisionSummary;
/**
 * Optional LLM polish — facts already fixed; model only Explains / Summarizes.
 * Uses ask_enhance module when enabled; never invents a decision.
 */
export declare function enhancePendingSummaryWithAi(workspaceRoot: string, event: StateTransitionEvent, base: PendingDecisionSummary): Promise<PendingDecisionSummary & {
    llm_enhanced?: boolean;
}>;
//# sourceMappingURL=decisionGenerator.d.ts.map