"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.readEntityIndex = readEntityIndex;
exports.rebuildEntityIndex = rebuildEntityIndex;
exports.ensureEntityIndex = ensureEntityIndex;
/**
 * Entity index — maps entity tokens → decision ids (优化.md §11 Persistence / §12 Index).
 */
const eventStore_js_1 = require("../../../cil/eventStore.js");
const io_js_1 = require("../../dimensions/io.js");
const paths_js_1 = require("../paths.js");
function tokensFrom(text) {
    return text
        .toLowerCase()
        .replace(/[^\w]+/g, ' ')
        .split(/\s+/)
        .filter((t) => t.length > 2 && t.length < 40)
        .slice(0, 24);
}
async function readEntityIndex(workspaceRoot) {
    const raw = await (0, io_js_1.readJsonFile)((0, paths_js_1.entityIndexPath)(workspaceRoot));
    if (raw?.schema === 'retrieval_entity_index.v1') {
        return raw;
    }
    return null;
}
async function rebuildEntityIndex(workspaceRoot) {
    const adrs = await (0, eventStore_js_1.readAllAdrRecords)(workspaceRoot).catch(() => []);
    const by_entity = {};
    for (const adr of adrs) {
        if (adr.status === 'superseded' || adr.status === 'deprecated') {
            continue;
        }
        const toks = tokensFrom(`${adr.title} ${adr.reason}`);
        for (const t of toks) {
            const list = by_entity[t] ?? [];
            if (!list.includes(adr.id)) {
                list.push(adr.id);
            }
            by_entity[t] = list.slice(-24);
        }
    }
    const artifact = {
        schema: 'retrieval_entity_index.v1',
        updated_at: new Date().toISOString(),
        by_entity,
    };
    await (0, io_js_1.writeJsonFile)((0, paths_js_1.entityIndexPath)(workspaceRoot), artifact);
    return artifact;
}
async function ensureEntityIndex(workspaceRoot) {
    const existing = await readEntityIndex(workspaceRoot);
    if (existing) {
        return existing;
    }
    return rebuildEntityIndex(workspaceRoot);
}
