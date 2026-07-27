"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.scoreImpactRadius = scoreImpactRadius;
exports.blastRadiusPoints = blastRadiusPoints;
exports.resolveImpactModuleHint = resolveImpactModuleHint;
exports.resolveImpactModuleCount = resolveImpactModuleCount;
const impactGraph_js_1 = require("../../dimensions/impactGraph.js");
/**
 * Impact Radius (优化.md 第四层):
 * ImpactScore = log(changed_files) * 10
 * Cap around +30 for very large blasts (doc example).
 */
function scoreImpactRadius(changedFiles, affectedModuleCount = 0) {
    const n = Math.max(changedFiles.length, affectedModuleCount > 0 ? affectedModuleCount : 0);
    if (n <= 0) {
        return { points: 0, reasons: [], moduleEstimate: 0 };
    }
    if (n === 1 && /button|icon|css|scss|style|readme|\.md$/i.test(changedFiles[0] ?? '')) {
        return {
            points: 0,
            reasons: [{ code: 'impact', detail: 'Single low-value UI/docs file', points: 0 }],
            moduleEstimate: 1,
        };
    }
    const raw = Math.log(Math.max(n, 1)) * 10;
    const points = Math.min(30, Math.round(raw));
    const modules = Math.max(affectedModuleCount, new Set(changedFiles.map((f) => {
        const parts = f.replace(/\\/g, '/').split('/').filter(Boolean);
        return parts.length >= 2 ? parts.slice(0, 2).join('/') : parts[0] ?? f;
    })).size);
    return {
        points,
        moduleEstimate: modules,
        reasons: [
            {
                code: 'impact',
                detail: `Impact radius ~${n} file(s) / ~${modules} module path(s)`,
                points,
            },
        ],
    };
}
/** Blast radius points for severity engine (affected modules → up to 30 per 优化.md). */
function blastRadiusPoints(moduleCount) {
    if (moduleCount <= 0) {
        return 0;
    }
    if (moduleCount === 1) {
        return 5;
    }
    if (moduleCount <= 3) {
        return 15;
    }
    if (moduleCount <= 5) {
        return 30;
    }
    return 30;
}
/** Resolve impacted module count from Impact Graph + changed files (优化.md Impact Graph). */
function resolveImpactModuleHint(impactGraph, files, domain) {
    if (!impactGraph?.entries?.length) {
        return 0;
    }
    const seeds = files
        .map((f) => f.replace(/\\/g, '/').split('/').filter(Boolean)[0] ?? '')
        .filter(Boolean);
    const matched = new Set();
    for (const seed of seeds.length ? seeds : [domain]) {
        for (const entry of (0, impactGraph_js_1.queryImpactGraph)(impactGraph, seed)) {
            for (const n of entry.impacted_nodes) {
                matched.add(n.module);
            }
        }
    }
    if (matched.size > 0) {
        return matched.size;
    }
    return impactGraph.entries[0]?.impacted_nodes?.length ?? 0;
}
/** Async helper — reads graph then resolves module hint. */
async function resolveImpactModuleCount(workspaceRoot, files, domain) {
    const graph = await (0, impactGraph_js_1.readImpactGraph)(workspaceRoot).catch(() => null);
    return resolveImpactModuleHint(graph, files, domain);
}
