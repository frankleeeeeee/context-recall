"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.readDecisionIndex = readDecisionIndex;
exports.rebuildDecisionIndex = rebuildDecisionIndex;
exports.ensureDecisionIndex = ensureDecisionIndex;
/**
 * Lightweight decision index for Retrieval (V1 §12). Rebuilt on Demand / after Accept.
 */
const eventStore_js_1 = require("../../../cil/eventStore.js");
const io_js_1 = require("../../dimensions/io.js");
const paths_js_1 = require("../paths.js");
async function readDecisionIndex(workspaceRoot) {
    const raw = await (0, io_js_1.readJsonFile)((0, paths_js_1.decisionIndexPath)(workspaceRoot));
    if (raw?.schema === 'retrieval_decision_index.v1') {
        return raw;
    }
    return null;
}
async function rebuildDecisionIndex(workspaceRoot) {
    const adrs = await (0, eventStore_js_1.readAllAdrRecords)(workspaceRoot).catch(() => []);
    const by_domain = {};
    const by_id = {};
    for (const adr of adrs) {
        if (adr.status === 'superseded' || adr.status === 'deprecated') {
            continue;
        }
        const domain = adr.state_transition?.domain ||
            inferDomain(`${adr.title} ${adr.reason}`) ||
            'other';
        by_domain[domain] = [...(by_domain[domain] ?? []), adr.id].slice(-32);
        by_id[adr.id] = {
            title: adr.title,
            domain,
            confidence: adr.confidence,
            freshness: adr.freshness,
        };
    }
    const artifact = {
        schema: 'retrieval_decision_index.v1',
        updated_at: new Date().toISOString(),
        by_domain,
        by_id,
    };
    await (0, io_js_1.writeJsonFile)((0, paths_js_1.decisionIndexPath)(workspaceRoot), artifact);
    return artifact;
}
async function ensureDecisionIndex(workspaceRoot) {
    const existing = await readDecisionIndex(workspaceRoot);
    if (existing) {
        return existing;
    }
    return rebuildDecisionIndex(workspaceRoot);
}
function inferDomain(text) {
    const t = text.toLowerCase();
    if (/postgres|sqlite|mysql|mongo|database|prisma|orm/.test(t)) {
        return 'database';
    }
    if (/auth|jwt|oauth|login/.test(t)) {
        return 'authentication';
    }
    if (/security|encrypt|tls/.test(t)) {
        return 'security';
    }
    if (/docker|k8s|deploy/.test(t)) {
        return 'deployment';
    }
    if (/cache|redis/.test(t)) {
        return 'cache';
    }
    return undefined;
}
