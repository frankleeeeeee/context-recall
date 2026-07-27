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
exports.writePendingDecision = writePendingDecision;
exports.readPendingDecision = readPendingDecision;
exports.listPendingDecisions = listPendingDecisions;
exports.readDecisionEvolutionGraph = readDecisionEvolutionGraph;
exports.ignorePendingDecision = ignorePendingDecision;
exports.commitPendingDecision = commitPendingDecision;
exports.mergeSupersededDecisions = mergeSupersededDecisions;
const fs = __importStar(require("node:fs/promises"));
const path = __importStar(require("node:path"));
const eventStore_js_1 = require("../../cil/eventStore.js");
const types_js_1 = require("../../cil/types.js");
const decisionGraph_js_1 = require("../../cil/decisionGraph.js");
const decisionLog_js_1 = require("../systems/decisionLog.js");
const paths_js_1 = require("../../cil/paths.js");
const io_js_1 = require("../dimensions/io.js");
const fingerprint_js_1 = require("./fingerprint.js");
const severityEngine_js_1 = require("./severity/severityEngine.js");
const types_js_2 = require("./candidate/types.js");
const paths_js_2 = require("./paths.js");
const types_js_3 = require("./types.js");
async function writePendingDecision(workspaceRoot, pending) {
    await (0, io_js_1.writeJsonFile)((0, paths_js_2.pendingDecisionPath)(workspaceRoot, pending.id), pending);
}
async function readPendingDecision(workspaceRoot, id) {
    const raw = await (0, io_js_1.readJsonFile)((0, paths_js_2.pendingDecisionPath)(workspaceRoot, id));
    if (raw?.schema === types_js_3.PENDING_DECISION_SCHEMA && raw.id === id) {
        return normalizePending(raw);
    }
    return null;
}
function normalizePending(raw) {
    // Spec aliases: pending ↔ waiting_review, accepted ↔ committed
    let status = raw.status;
    if (status === 'pending') {
        status = 'waiting_review';
    }
    if (status === 'accepted') {
        status = 'committed';
    }
    if (!raw.severity) {
        const beforeLabel = (0, fingerprint_js_1.domainLabel)(raw.before);
        const afterLabel = (0, fingerprint_js_1.domainLabel)(raw.after);
        const breakdown = raw.candidate_breakdown
            ? {
                state_transition: raw.candidate_breakdown.state_transition ?? 0,
                architecture_pattern: raw.candidate_breakdown.architecture_pattern ?? 0,
                dependency: raw.candidate_breakdown.dependency ?? 0,
                impact: raw.candidate_breakdown.impact ?? 0,
                historical_conflict: raw.candidate_breakdown.historical_conflict ?? 0,
                raw_total: raw.candidate_breakdown.raw_total ?? raw.score ?? 0,
                total: raw.candidate_breakdown.total ?? raw.score ?? 50,
            }
            : {
                state_transition: 0,
                architecture_pattern: 0,
                dependency: 0,
                impact: 0,
                historical_conflict: 0,
                raw_total: raw.score ?? 0,
                total: raw.score ?? 50,
            };
        const legacyCandidate = {
            schema: types_js_2.DECISION_CANDIDATE_SCHEMA,
            id: raw.candidate_id ?? `legacy_${raw.id}`,
            domain: raw.domain,
            transition_label: `${beforeLabel} → ${afterLabel}`,
            before: raw.before,
            after: raw.after,
            affectedFiles: raw.affectedFiles ?? [],
            transition_id: raw.transition_id,
            sessionId: raw.sessionId,
            candidate_score: raw.score ?? 50,
            tier: 'candidate',
            breakdown,
            reasons: [],
            confidence: raw.confidence ?? 0.5,
            created_at: raw.created_at,
        };
        const severity = (0, severityEngine_js_1.scoreDecisionSeverity)({ candidate: legacyCandidate }).severity;
        return { ...raw, status, severity };
    }
    return status === raw.status ? raw : { ...raw, status };
}
async function listPendingDecisions(workspaceRoot, status = 'waiting_review') {
    const matchStatus = (s) => {
        if (status === 'all') {
            return true;
        }
        if (status === 'waiting_review' || status === 'pending') {
            return s === 'waiting_review' || s === 'pending';
        }
        if (status === 'committed' || status === 'accepted') {
            return s === 'committed' || s === 'accepted';
        }
        return s === status;
    };
    try {
        const dir = (0, paths_js_2.pendingDecisionsDir)(workspaceRoot);
        const files = await fs.readdir(dir);
        const out = [];
        for (const f of files) {
            if (!f.endsWith('.json')) {
                continue;
            }
            const raw = await (0, io_js_1.readJsonFile)(path.join(dir, f));
            if (raw?.schema !== types_js_3.PENDING_DECISION_SCHEMA) {
                continue;
            }
            const normalized = normalizePending(raw);
            if (!matchStatus(normalized.status)) {
                continue;
            }
            out.push(normalized);
        }
        return out.sort((a, b) => {
            const sev = (b.severity === 'CRITICAL' ? 4 : b.severity === 'HIGH' ? 3 : b.severity === 'NORMAL' ? 2 : 1) -
                (a.severity === 'CRITICAL' ? 4 : a.severity === 'HIGH' ? 3 : a.severity === 'NORMAL' ? 2 : 1);
            if (sev !== 0) {
                return sev;
            }
            return b.created_at.localeCompare(a.created_at);
        });
    }
    catch {
        return [];
    }
}
async function readDecisionEvolutionGraph(workspaceRoot) {
    const raw = await (0, io_js_1.readJsonFile)((0, paths_js_2.decisionEvolutionGraphPath)(workspaceRoot));
    if (raw?.schema === types_js_3.DECISION_EVOLUTION_GRAPH_SCHEMA) {
        return raw;
    }
    return null;
}
async function upsertEvolutionGraph(workspaceRoot, patch) {
    const existing = (await readDecisionEvolutionGraph(workspaceRoot)) ?? {
        schema: types_js_3.DECISION_EVOLUTION_GRAPH_SCHEMA,
        updated_at: new Date().toISOString(),
        edges: [],
        pending_ids: [],
        transition_ids: [],
    };
    const edges = patch.edge
        ? [...existing.edges.filter((e) => e.to_decision_id !== patch.edge.to_decision_id), patch.edge]
        : existing.edges;
    let pending_ids = [...existing.pending_ids];
    if (patch.pending_id && !pending_ids.includes(patch.pending_id)) {
        pending_ids.push(patch.pending_id);
    }
    if (patch.remove_pending_id) {
        pending_ids = pending_ids.filter((id) => id !== patch.remove_pending_id);
    }
    const transition_ids = [...existing.transition_ids];
    if (patch.transition_id && !transition_ids.includes(patch.transition_id)) {
        transition_ids.push(patch.transition_id);
    }
    const graph = {
        schema: types_js_3.DECISION_EVOLUTION_GRAPH_SCHEMA,
        updated_at: new Date().toISOString(),
        edges: edges.slice(-256),
        pending_ids: pending_ids.slice(-128),
        transition_ids: transition_ids.slice(-256),
    };
    await (0, io_js_1.writeJsonFile)((0, paths_js_2.decisionEvolutionGraphPath)(workspaceRoot), graph);
    return graph;
}
/** Ignore a pending decision (human chose not to commit). */
async function ignorePendingDecision(workspaceRoot, pendingId) {
    const pending = await readPendingDecision(workspaceRoot, pendingId);
    if (!pending || (pending.status !== 'waiting_review' && pending.status !== 'pending')) {
        return null;
    }
    const next = {
        ...pending,
        status: 'ignored',
        updated_at: new Date().toISOString(),
    };
    await writePendingDecision(workspaceRoot, next);
    await upsertEvolutionGraph(workspaceRoot, { remove_pending_id: pendingId });
    return next;
}
/**
 * Human-confirmed Decision Commit — like a git commit for "why state changed".
 * Never auto-commits from MCP/agent without explicit call after user confirmation.
 */
async function commitPendingDecision(workspaceRoot, input) {
    const pending = await readPendingDecision(workspaceRoot, input.pending_id);
    if (!pending) {
        throw new Error(`Pending decision not found: ${input.pending_id}`);
    }
    if (pending.status !== 'waiting_review' &&
        pending.status !== 'pending' &&
        pending.status !== 'edited') {
        throw new Error(`Pending decision ${input.pending_id} is ${pending.status}, not reviewable`);
    }
    const decisionText = (input.decision ?? pending.generatedSummary.decision).trim();
    const why = (input.why ?? pending.generatedSummary.possibleWhy).trim();
    const alternatives = input.alternatives ?? pending.generatedSummary.alternatives;
    const tradeoffs = input.tradeoffs ?? pending.generatedSummary.tradeoffs;
    const impact = input.impact ?? pending.generatedSummary.impact;
    const confidence = Math.max(0, Math.min(0.99, typeof pending.confidence === 'number' ? pending.confidence : 0.5));
    const decisionId = `ADR-EVO-${Date.now().toString(36).toUpperCase()}`;
    const now = new Date().toISOString();
    const evidenceItems = (pending.evidence?.evidence ?? []).map((e) => ({
        type: e.type,
        reason: e.reason || e.detail || '',
    }));
    const adr = {
        schema: types_js_1.ADR_RECORD_SCHEMA,
        id: decisionId,
        title: decisionText.slice(0, 120),
        status: 'accepted',
        date: now.slice(0, 10),
        reason: why,
        alternatives,
        risk: pending.score >= 80 ? 'high' : pending.score >= 60 ? 'medium' : 'low',
        related_events: [pending.transition_id],
        edges: [pending.transition_id],
        freshness: 'fresh',
        last_verified: now,
        tradeoffs,
        impact,
        confidence,
        evidence: evidenceItems.length ? evidenceItems : undefined,
        state_transition: {
            domain: pending.domain,
            before: (0, fingerprint_js_1.domainLabel)(pending.before),
            after: (0, fingerprint_js_1.domainLabel)(pending.after),
        },
        provenance: {
            source: input.source ?? pending.source ?? 'manual',
            session: pending.sessionId,
            transition_id: pending.transition_id,
            pending_id: pending.id,
            candidate_id: pending.candidate_id,
        },
    };
    await (0, eventStore_js_1.writeAdrRecord)(workspaceRoot, adr);
    const index = await (0, eventStore_js_1.readCognitiveEventIndex)(workspaceRoot);
    const eventIds = index?.event_ids ?? [];
    const adrIds = [...(index?.adr_ids ?? []), decisionId];
    await (0, eventStore_js_1.persistCilIndex)(workspaceRoot, eventIds, adrIds);
    const allAdrs = await (0, eventStore_js_1.readAllAdrRecords)(workspaceRoot);
    await (0, decisionGraph_js_1.persistDecisionGraph)(workspaceRoot, allAdrs).catch(() => undefined);
    await (0, decisionLog_js_1.appendDecisionLogEntry)(workspaceRoot, {
        decision_id: decisionId,
        title: adr.title,
        context: `Decision Evolution commit from ${pending.id}`,
        alternatives,
        selected: decisionText,
        reason: why,
        tradeoffs,
        impact_scope: impact,
        linked_intent: 'project',
        reversibility: 'unknown',
        timestamp: now,
    });
    const nextPending = {
        ...pending,
        status: 'committed',
        updated_at: now,
        committed_decision_id: decisionId,
        generatedSummary: {
            decision: decisionText,
            possibleWhy: why,
            alternatives,
            tradeoffs,
            impact,
        },
    };
    await writePendingDecision(workspaceRoot, nextPending);
    const fromState = (0, fingerprint_js_1.domainLabel)(pending.before);
    const toState = (0, fingerprint_js_1.domainLabel)(pending.after);
    const { findSupersededDecisionId } = await Promise.resolve().then(() => __importStar(require('./lifecycleStaleBridge.js')));
    const from_decision_id = await findSupersededDecisionId(workspaceRoot, pending.domain, fromState).catch(() => undefined);
    await upsertEvolutionGraph(workspaceRoot, {
        edge: {
            from_decision_id,
            to_decision_id: decisionId,
            transition_id: pending.transition_id,
            domain: pending.domain,
            from: fromState,
            to: toState,
            from_state: fromState,
            to_state: toState,
            at: now,
        },
        remove_pending_id: pending.id,
        transition_id: pending.transition_id,
    });
    // Retrieval Intelligence: refresh all indexes after Accept (闭环)
    await Promise.resolve().then(() => __importStar(require('../retrieval/index/rebuildIndexes.js'))).then((m) => m.rebuildAllRetrievalIndexes(workspaceRoot))
        .catch(() => undefined);
    return {
        workspaceRoot,
        pending_id: pending.id,
        decision_id: decisionId,
        adr_path: (0, paths_js_1.adrPath)(workspaceRoot, decisionId),
        status: 'committed',
        confidence,
    };
}
/** CLI audit: mark older ADR superseded by newer (优化.md 合并决策). */
async function mergeSupersededDecisions(workspaceRoot, oldId, newId) {
    const adrs = await (0, eventStore_js_1.readAllAdrRecords)(workspaceRoot);
    const older = adrs.find((a) => a.id === oldId);
    const newer = adrs.find((a) => a.id === newId);
    if (!older || !newer) {
        throw new Error('Both ADR ids must exist under .contora/decisions/');
    }
    older.status = 'superseded';
    older.superseded_by = newId;
    if (!older.edges.includes(newId)) {
        older.edges = [...older.edges, newId];
    }
    if (!newer.edges.includes(oldId)) {
        newer.edges = [...newer.edges, oldId];
    }
    await (0, eventStore_js_1.writeAdrRecord)(workspaceRoot, older);
    await (0, eventStore_js_1.writeAdrRecord)(workspaceRoot, newer);
    await (0, decisionGraph_js_1.persistDecisionGraph)(workspaceRoot, await (0, eventStore_js_1.readAllAdrRecords)(workspaceRoot)).catch(() => undefined);
    return { old_id: oldId, new_id: newId };
}
