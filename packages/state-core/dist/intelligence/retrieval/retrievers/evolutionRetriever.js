"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.retrieveEvolutionItems = retrieveEvolutionItems;
/**
 * Evolution Retriever — Decision Evolution Graph from/to chains (V1 §7.2).
 * Prefers evolution-index when available.
 */
const commitManager_js_1 = require("../../decision-evolution/commitManager.js");
const eventStore_js_1 = require("../../../cil/eventStore.js");
const evolutionIndex_js_1 = require("../index/evolutionIndex.js");
async function retrieveEvolutionItems(workspaceRoot, ctx) {
    await (0, evolutionIndex_js_1.ensureEvolutionIndex)(workspaceRoot).catch(() => undefined);
    const index = await (0, evolutionIndex_js_1.readEvolutionIndex)(workspaceRoot);
    const graph = await (0, commitManager_js_1.readDecisionEvolutionGraph)(workspaceRoot);
    if (!graph?.edges?.length && !index?.edge_count) {
        return [];
    }
    const adrs = await (0, eventStore_js_1.readAllAdrRecords)(workspaceRoot).catch(() => []);
    const byId = new Map(adrs.map((a) => [a.id, a]));
    const items = [];
    if (index && ctx.domains.length) {
        for (const domain of ctx.domains) {
            for (const edge of index.by_domain[domain] ?? []) {
                const adr = byId.get(edge.to_decision_id);
                items.push({
                    id: `evo_${edge.to_decision_id}`,
                    type: 'evolution',
                    title: `${edge.from} → ${edge.to}`,
                    body: adr?.reason ?? `Accepted ${edge.to_decision_id}`,
                    domain,
                    confidence: adr?.confidence,
                    at: edge.at,
                    why_included: `evolution-index match for ${domain}`,
                    meta: { to_decision_id: edge.to_decision_id },
                });
            }
        }
        if (items.length) {
            return items.slice(0, 12);
        }
    }
    for (const edge of [...(graph?.edges ?? [])].reverse().slice(0, 32)) {
        if (ctx.domains.length &&
            edge.domain &&
            !ctx.domains.includes(edge.domain) &&
            ctx.risk !== 'high') {
            continue;
        }
        const adr = byId.get(edge.to_decision_id);
        const from = edge.from ?? edge.from_state ?? '?';
        const to = edge.to ?? edge.to_state ?? '?';
        items.push({
            id: `evo_${edge.to_decision_id}`,
            type: 'evolution',
            title: `${from} → ${to}`,
            body: adr?.reason ?? `Accepted ${edge.to_decision_id}`,
            domain: edge.domain,
            confidence: adr?.confidence,
            at: edge.at,
            why_included: `evolution edge for ${edge.domain || 'project'}`,
            meta: {
                from_decision_id: edge.from_decision_id,
                to_decision_id: edge.to_decision_id,
                transition_id: edge.transition_id,
            },
        });
    }
    return items.slice(0, 12);
}
