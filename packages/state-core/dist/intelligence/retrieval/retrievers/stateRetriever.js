"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.retrieveStateItems = retrieveStateItems;
/**
 * State Retriever — project-state.json domains (V1 §7.4).
 */
const stateAnalyzer_js_1 = require("../../decision-evolution/stateAnalyzer.js");
const fingerprint_js_1 = require("../../decision-evolution/fingerprint.js");
async function retrieveStateItems(workspaceRoot, ctx) {
    const state = await (0, stateAnalyzer_js_1.readProjectState)(workspaceRoot);
    if (!state) {
        return [];
    }
    const items = [];
    const domains = Object.keys(state.domains ?? {});
    for (const domain of domains) {
        if (ctx.domains.length && !ctx.domains.includes(domain) && ctx.risk !== 'high') {
            // still show top-level fingerprint when few domains
            if (domains.length > 4) {
                continue;
            }
        }
        const val = state.domains[domain];
        const label = (0, fingerprint_js_1.domainLabel)(val ?? null);
        items.push({
            id: `state_${domain}`,
            type: 'state',
            title: `${domain}: ${label}`,
            body: typeof val === 'object' && val ? JSON.stringify(val) : String(label),
            domain,
            importance: domain === 'database' || domain === 'authentication' ? 20 : 10,
            at: state.updated_at,
            why_included: 'current project-state fact',
            meta: { fingerprint: state.fingerprint },
        });
    }
    if (state.signals?.length) {
        items.push({
            id: 'state_signals',
            type: 'state',
            title: 'State signals',
            body: state.signals.slice(0, 12).join(', '),
            why_included: 'project-state signals',
        });
    }
    return items.slice(0, 16);
}
