"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.readEvolutionIndex = readEvolutionIndex;
exports.rebuildEvolutionIndex = rebuildEvolutionIndex;
exports.ensureEvolutionIndex = ensureEvolutionIndex;
/**
 * Evolution index — domain → from/to edges (优化.md §11 / §12).
 */
const commitManager_js_1 = require("../../decision-evolution/commitManager.js");
const io_js_1 = require("../../dimensions/io.js");
const paths_js_1 = require("../paths.js");
async function readEvolutionIndex(workspaceRoot) {
    const raw = await (0, io_js_1.readJsonFile)((0, paths_js_1.evolutionIndexPath)(workspaceRoot));
    if (raw?.schema === 'retrieval_evolution_index.v1') {
        return raw;
    }
    return null;
}
async function rebuildEvolutionIndex(workspaceRoot) {
    const graph = await (0, commitManager_js_1.readDecisionEvolutionGraph)(workspaceRoot);
    const by_domain = {};
    for (const edge of graph?.edges ?? []) {
        const domain = edge.domain || 'other';
        const list = by_domain[domain] ?? [];
        list.push({
            from: edge.from ?? edge.from_state ?? '?',
            to: edge.to ?? edge.to_state ?? '?',
            to_decision_id: edge.to_decision_id,
            at: edge.at,
        });
        by_domain[domain] = list.slice(-48);
    }
    const artifact = {
        schema: 'retrieval_evolution_index.v1',
        updated_at: new Date().toISOString(),
        by_domain,
        edge_count: graph?.edges?.length ?? 0,
    };
    await (0, io_js_1.writeJsonFile)((0, paths_js_1.evolutionIndexPath)(workspaceRoot), artifact);
    return artifact;
}
async function ensureEvolutionIndex(workspaceRoot) {
    const existing = await readEvolutionIndex(workspaceRoot);
    if (existing) {
        return existing;
    }
    return rebuildEvolutionIndex(workspaceRoot);
}
