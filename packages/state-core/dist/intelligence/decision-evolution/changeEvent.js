"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.TASK_SESSION_SCHEMA = exports.CHANGE_EVENT_SCHEMA = void 0;
exports.normalizeChangeEvent = normalizeChangeEvent;
/**
 * Unified change observation (优化.md / V2 §五) — facts only, not decisions.
 * Canonical schema: change_event.v1
 */
exports.CHANGE_EVENT_SCHEMA = 'change_event.v1';
exports.TASK_SESSION_SCHEMA = 'task_session.v1';
function makeChangeId() {
    return `chg_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 6)}`;
}
function normalizeChangeEvent(input, defaults) {
    const rawType = input.type;
    const action = input.action ??
        (rawType === 'create' ||
            rawType === 'modify' ||
            rawType === 'delete' ||
            rawType === 'rename'
            ? rawType
            : undefined) ??
        'modify';
    const path = (input.filePath ?? input.path ?? '').replace(/\\/g, '/');
    const nowIso = input.at ?? new Date().toISOString();
    const ts = input.timestamp ?? Date.parse(nowIso);
    return {
        schema: exports.CHANGE_EVENT_SCHEMA,
        id: input.id?.trim() || makeChangeId(),
        sessionId: input.sessionId ?? defaults?.sessionId,
        source: input.source ?? defaults?.source ?? 'manual',
        type: action,
        action,
        filePath: path,
        path,
        timestamp: Number.isFinite(ts) ? ts : Date.now(),
        at: nowIso,
        metadata: input.metadata,
    };
}
