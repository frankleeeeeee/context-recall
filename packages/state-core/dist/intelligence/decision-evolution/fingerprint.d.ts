import type { DomainStateValue, ProjectStateSnapshot } from './types.js';
export { DOMAIN_SCORE, PENDING_SCORE_THRESHOLD, scoreTransition, shouldCreatePendingByScore as shouldCreatePending, } from './decisionScore.js';
export declare function domainLabel(value: DomainStateValue | string | null | undefined): string;
export declare function fingerprintDomains(domains: ProjectStateSnapshot['domains']): string;
//# sourceMappingURL=fingerprint.d.ts.map