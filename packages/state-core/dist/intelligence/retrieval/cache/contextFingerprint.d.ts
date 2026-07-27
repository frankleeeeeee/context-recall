import type { RetrievalRequest } from '../types.js';
export declare function resolveGitHead(workspaceRoot: string): Promise<string | undefined>;
export declare function buildContextFingerprint(workspaceRoot: string, request: RetrievalRequest): Promise<Omit<import('../types.js').ContextFingerprintInfo, 'hash'>>;
export declare function fingerprintHash(fp: Omit<import('../types.js').ContextFingerprintInfo, 'hash'>): string;
//# sourceMappingURL=contextFingerprint.d.ts.map