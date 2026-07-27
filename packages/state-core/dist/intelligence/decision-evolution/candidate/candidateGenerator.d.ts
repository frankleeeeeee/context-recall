import type { StateTransitionEvent } from '../types.js';
import type { CandidateGenerationContext, DecisionCandidate } from './types.js';
export declare function generateDecisionCandidates(transitions: StateTransitionEvent[], ctx: CandidateGenerationContext): Promise<DecisionCandidate[]>;
export declare function shouldPromoteCandidate(tier: DecisionCandidate['tier']): boolean;
//# sourceMappingURL=candidateGenerator.d.ts.map