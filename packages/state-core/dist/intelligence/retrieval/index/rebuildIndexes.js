"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.rebuildAllRetrievalIndexes = rebuildAllRetrievalIndexes;
/**
 * Rebuild all retrieval indexes (Decision Commit / Evolution / Lifecycle triggers).
 */
const decisionIndex_js_1 = require("./decisionIndex.js");
const entityIndex_js_1 = require("./entityIndex.js");
const evolutionIndex_js_1 = require("./evolutionIndex.js");
async function rebuildAllRetrievalIndexes(workspaceRoot) {
    const [decision, entity, evolution] = await Promise.all([
        (0, decisionIndex_js_1.rebuildDecisionIndex)(workspaceRoot),
        (0, entityIndex_js_1.rebuildEntityIndex)(workspaceRoot),
        (0, evolutionIndex_js_1.rebuildEvolutionIndex)(workspaceRoot),
    ]);
    return { decision, entity, evolution };
}
