"use strict";
var __createBinding = (this && this.__createBinding) || (Object.create ? (function(o, m, k, k2) {
    if (k2 === undefined) k2 = k;
    var desc = Object.getOwnPropertyDescriptor(m, k);
    if (!desc || ("get" in desc ? !m.__esModule : desc.writable || desc.configurable)) {
      desc = { enumerable: true, get: function() { return m[k]; } };
    }
    Object.defineProperty(o, k2, desc);
}) : (function(o, m, k, k2) {
    if (k2 === undefined) k2 = k;
    o[k2] = m[k];
}));
var __setModuleDefault = (this && this.__setModuleDefault) || (Object.create ? (function(o, v) {
    Object.defineProperty(o, "default", { enumerable: true, value: v });
}) : function(o, v) {
    o["default"] = v;
});
var __importStar = (this && this.__importStar) || (function () {
    var ownKeys = function(o) {
        ownKeys = Object.getOwnPropertyNames || function (o) {
            var ar = [];
            for (var k in o) if (Object.prototype.hasOwnProperty.call(o, k)) ar[ar.length] = k;
            return ar;
        };
        return ownKeys(o);
    };
    return function (mod) {
        if (mod && mod.__esModule) return mod;
        var result = {};
        if (mod != null) for (var k = ownKeys(mod), i = 0; i < k.length; i++) if (k[i] !== "default") __createBinding(result, mod, k[i]);
        __setModuleDefault(result, mod);
        return result;
    };
})();
Object.defineProperty(exports, "__esModule", { value: true });
exports.markConflictingDecisionsStale = markConflictingDecisionsStale;
exports.findSupersededDecisionId = findSupersededDecisionId;
/**
 * When a new StateTransition conflicts with an accepted ADR, mark that ADR stale
 * and push it toward the Lifecycle review queue (V2 Phase 3 / §十一).
 */
const eventStore_js_1 = require("../../cil/eventStore.js");
const fingerprint_js_1 = require("./fingerprint.js");
const store_js_1 = require("../../lifecycle/store.js");
function tokens(text) {
    return text
        .toLowerCase()
        .replace(/[^\w]+/g, ' ')
        .split(/\s+/)
        .filter((t) => t.length > 2);
}
function adrConflictsWithTransition(title, reason, alternatives, transition) {
    const beforeLabel = (0, fingerprint_js_1.domainLabel)(transition.before).toLowerCase();
    const afterLabel = (0, fingerprint_js_1.domainLabel)(transition.after).toLowerCase();
    if (beforeLabel === afterLabel) {
        return false;
    }
    const blob = `${title} ${reason} ${alternatives.join(' ')}`.toLowerCase();
    if (beforeLabel !== 'none' && (blob.includes(beforeLabel) || tokens(beforeLabel).some((t) => blob.includes(t)))) {
        return true;
    }
    const domainHints = {
        database: /database|sqlite|postgres|mysql|mongo|prisma|orm/,
        authentication: /auth|jwt|oauth|session|login|passport/,
        deployment: /deploy|docker|k8s|infra|terraform/,
        cache: /cache|redis/,
        security: /security|encrypt|tls|secret/,
        architecture: /architecture|microservice|monolith/,
    };
    const hint = domainHints[transition.domain];
    return !!hint?.test(blob) && beforeLabel !== 'none';
}
/**
 * Mark conflicting historical decisions stale so Lifecycle review queue picks them up.
 */
async function markConflictingDecisionsStale(workspaceRoot, transitions) {
    if (!transitions.length) {
        return { marked: [], transition_ids: [] };
    }
    const adrs = await (0, eventStore_js_1.readAllAdrRecords)(workspaceRoot).catch(() => []);
    const marked = [];
    const transition_ids = [];
    for (const t of transitions) {
        transition_ids.push(t.id);
        for (const adr of adrs) {
            if (adr.status === 'superseded' || adr.status === 'deprecated') {
                continue;
            }
            if (!adrConflictsWithTransition(adr.title, adr.reason, adr.alternatives ?? [], t)) {
                continue;
            }
            if (adr.freshness === 'stale' && marked.includes(adr.id)) {
                continue;
            }
            adr.freshness = 'stale';
            await (0, eventStore_js_1.writeAdrRecord)(workspaceRoot, adr);
            const existing = (await (0, store_js_1.readDecisionLifecycleMeta)(workspaceRoot, adr.id).catch(() => null)) ??
                {};
            const note = `Superseded by state transition ${t.domain}: ${(0, fingerprint_js_1.domainLabel)(t.before)} → ${(0, fingerprint_js_1.domainLabel)(t.after)} (${t.id})`;
            const nextMeta = {
                ...existing,
                verification_evidence: [note, ...(existing.verification_evidence ?? [])].slice(0, 8),
                // Force re-verify window: clear verified_at so freshness engine treats as aged
                verified_at: existing.verified_at ?? adr.last_verified,
                expire_after_days: 1,
            };
            await (0, store_js_1.writeDecisionLifecycleMeta)(workspaceRoot, adr.id, nextMeta);
            if (!marked.includes(adr.id)) {
                marked.push(adr.id);
            }
        }
    }
    if (marked.length) {
        try {
            const { computeKnowledgeLifecycle } = await Promise.resolve().then(() => __importStar(require('../../lifecycle/engine.js')));
            await computeKnowledgeLifecycle(workspaceRoot);
        }
        catch {
            /* best-effort — index rebuild may need full CIL sync */
        }
        // Lifecycle Update → refresh retrieval indexes (优化.md §12)
        await Promise.resolve().then(() => __importStar(require('../retrieval/index/rebuildIndexes.js'))).then((m) => m.rebuildAllRetrievalIndexes(workspaceRoot))
            .catch(() => undefined);
    }
    return { marked, transition_ids };
}
/** Find prior ADR id most likely superseded by this pending transition (for evolution edge). */
async function findSupersededDecisionId(workspaceRoot, domain, beforeLabel) {
    const adrs = await (0, eventStore_js_1.readAllAdrRecords)(workspaceRoot).catch(() => []);
    const needle = beforeLabel.toLowerCase();
    if (!needle || needle === 'none') {
        return undefined;
    }
    for (const adr of adrs) {
        if (adr.status === 'superseded' || adr.status === 'deprecated') {
            continue;
        }
        const blob = `${adr.title} ${adr.reason}`.toLowerCase();
        if (blob.includes(needle) || blob.includes(domain.toLowerCase())) {
            return adr.id;
        }
    }
    return undefined;
}
