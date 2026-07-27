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
exports.detectStateTransitions = detectStateTransitions;
exports.persistStateTransition = persistStateTransition;
exports.formatTransitionTrigger = formatTransitionTrigger;
const io_js_1 = require("../dimensions/io.js");
const fingerprint_js_1 = require("./fingerprint.js");
const paths_js_1 = require("./paths.js");
const stateAnalyzer_js_1 = require("./stateAnalyzer.js");
const types_js_1 = require("./types.js");
const TRACKED_DOMAINS = [
    'database',
    'authentication',
    'security',
    'architecture',
    'api_contract',
    'cache',
    'deployment',
    'dependency',
    'config',
    'ui',
];
function makeId(domain) {
    return `st_${domain}_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 6)}`;
}
/** Compare before/after project-state snapshots → state transition facts (not decisions). */
function detectStateTransitions(before, after, opts) {
    const transitions = [];
    const timestamp = after.updated_at;
    const affectedFiles = opts?.affectedFiles?.length
        ? opts.affectedFiles
        : after.source_files;
    for (const domain of TRACKED_DOMAINS) {
        const prevVal = before?.domains[domain];
        const nextVal = after.domains[domain];
        const prevKey = (0, stateAnalyzer_js_1.domainKey)(domain, prevVal);
        const nextKey = (0, stateAnalyzer_js_1.domainKey)(domain, nextVal);
        if (prevKey === nextKey) {
            continue;
        }
        // First baseline: only emit when we had a previous snapshot (avoid flooding on init).
        if (!before) {
            continue;
        }
        // Ignore pure "none → something" noise for ui/config unless type meaningfully changes.
        if (domain === 'ui' && prevKey === 'none') {
            continue;
        }
        const score = (0, fingerprint_js_1.scoreTransition)(domain, prevKey !== 'none' && nextKey !== 'none' ? 20 : 0);
        transitions.push({
            schema: types_js_1.STATE_TRANSITION_SCHEMA,
            id: makeId(domain),
            type: 'state_transition',
            domain,
            before: prevVal ?? (prevKey === 'none' ? null : prevKey),
            after: nextVal ?? (nextKey === 'none' ? null : nextKey),
            affectedFiles,
            sessionId: opts?.sessionId,
            timestamp,
            score,
        });
    }
    return transitions;
}
async function persistStateTransition(workspaceRoot, event) {
    // Canonical: decision-events/transitions/ (微调 §8)
    await (0, io_js_1.writeJsonFile)((0, paths_js_1.stateTransitionPath)(workspaceRoot, event.id), event);
    // Mirror legacy path for older readers
    const { legacyStateTransitionPath } = await Promise.resolve().then(() => __importStar(require('./paths.js')));
    await (0, io_js_1.writeJsonFile)(legacyStateTransitionPath(workspaceRoot, event.id), event);
}
function formatTransitionTrigger(event) {
    return `${event.domain} transition: ${(0, fingerprint_js_1.domainLabel)(event.before)} → ${(0, fingerprint_js_1.domainLabel)(event.after)}`;
}
