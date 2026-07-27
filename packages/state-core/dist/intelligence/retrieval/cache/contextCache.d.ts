import type { ContextPackage, RetrievalRequest } from '../types.js';
export { buildContextFingerprint, fingerprintHash } from './contextFingerprint.js';
export declare function cacheKey(workspaceRoot: string, request: RetrievalRequest): Promise<string>;
export declare function readCachedPackage(workspaceRoot: string, request: RetrievalRequest): Promise<ContextPackage | null>;
export declare function writeCachedPackage(workspaceRoot: string, request: RetrievalRequest, pkg: ContextPackage): Promise<void>;
export declare function clearRetrievalCache(workspaceRoot: string): Promise<void>;
//# sourceMappingURL=contextCache.d.ts.map