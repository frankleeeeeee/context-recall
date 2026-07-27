/**
 * ChangeEventBus — unified ingress for IDE / MCP / CLI (V2 §五).
 * Publishers append to the active TaskSession; subscribers get notify hooks.
 */
import type { ChangeEvent, ChangeEventAction, ChangeEventSource } from './changeEvent.js';
import { type TaskSessionSource } from './taskSessionManager.js';
export type ChangeEventListener = (event: ChangeEvent, workspaceRoot: string) => void | Promise<void>;
export declare function subscribeChangeEvents(listener: ChangeEventListener): () => void;
export interface PublishChangeInput {
    path: string;
    action: ChangeEventAction;
    source: ChangeEventSource | TaskSessionSource | string;
    sessionId?: string;
    metadata?: ChangeEvent['metadata'];
    id?: string;
}
/** Publish one file change into Task Session + notify listeners. */
export declare function publishChangeEvent(workspaceRoot: string, input: PublishChangeInput): Promise<ChangeEvent>;
/** Batch publish (CLI git diff / MCP multi-file tool result). */
export declare function publishChangeEvents(workspaceRoot: string, inputs: PublishChangeInput[]): Promise<ChangeEvent[]>;
/**
 * Parse `git diff --name-status` / `git status --porcelain` style lines into publish inputs.
 * Status codes: A=create, M=modify, D=delete, R=rename.
 */
export declare function parseGitNameStatus(text: string, source?: ChangeEventSource | string): PublishChangeInput[];
/** Collect working-tree changes via git and publish to Task Session. */
export declare function publishGitWorkingTreeChanges(workspaceRoot: string, source?: ChangeEventSource | string): Promise<ChangeEvent[]>;
//# sourceMappingURL=changeEventBus.d.ts.map