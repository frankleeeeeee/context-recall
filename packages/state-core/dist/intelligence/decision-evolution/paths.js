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
exports.EVIDENCE_DIR = exports.DECISION_EVOLUTION_GRAPH_FILE = exports.EVOLUTION_DIR = exports.PENDING_DECISIONS_DIR = exports.DECISION_EVENTS_TRANSITIONS_DIR = exports.DECISION_EVENTS_DIR = exports.COGNITIVE_FILE_CHANGES_DIR = exports.STATE_TRANSITION_DIR = exports.PROJECT_STATE_FILE = exports.STATE_DIR = void 0;
exports.projectStatePath = projectStatePath;
exports.stateTransitionDir = stateTransitionDir;
exports.decisionEventsTransitionsDir = decisionEventsTransitionsDir;
exports.stateTransitionPath = stateTransitionPath;
exports.legacyStateTransitionPath = legacyStateTransitionPath;
exports.cognitiveFileChangePath = cognitiveFileChangePath;
exports.evidencePath = evidencePath;
exports.pendingDecisionsDir = pendingDecisionsDir;
exports.pendingDecisionPath = pendingDecisionPath;
exports.decisionEvolutionGraphPath = decisionEvolutionGraphPath;
const path = __importStar(require("node:path"));
const paths_js_1 = require("../paths.js");
exports.STATE_DIR = 'state';
exports.PROJECT_STATE_FILE = 'project-state.json';
/** Legacy path — still written for compatibility */
exports.STATE_TRANSITION_DIR = path.join('cognitive-events', 'state-transition');
exports.COGNITIVE_FILE_CHANGES_DIR = path.join('cognitive-events', 'file-changes');
/** Canonical decision-event facts (微调 §8) — separate from decisions / evolution */
exports.DECISION_EVENTS_DIR = 'decision-events';
exports.DECISION_EVENTS_TRANSITIONS_DIR = path.join(exports.DECISION_EVENTS_DIR, 'transitions');
exports.PENDING_DECISIONS_DIR = path.join('lifecycle', 'pending-decisions');
exports.EVOLUTION_DIR = 'evolution';
exports.DECISION_EVOLUTION_GRAPH_FILE = 'decision_evolution_graph.json';
exports.EVIDENCE_DIR = path.join('decision-events', 'evidence');
function projectStatePath(workspaceRoot) {
    return path.join((0, paths_js_1.contoraRoot)(workspaceRoot), exports.STATE_DIR, exports.PROJECT_STATE_FILE);
}
function stateTransitionDir(workspaceRoot) {
    return path.join((0, paths_js_1.contoraRoot)(workspaceRoot), exports.STATE_TRANSITION_DIR);
}
function decisionEventsTransitionsDir(workspaceRoot) {
    return path.join((0, paths_js_1.contoraRoot)(workspaceRoot), exports.DECISION_EVENTS_TRANSITIONS_DIR);
}
function stateTransitionPath(workspaceRoot, id) {
    return path.join(decisionEventsTransitionsDir(workspaceRoot), `${id}.json`);
}
/** Legacy cognitive-events path (mirror). */
function legacyStateTransitionPath(workspaceRoot, id) {
    return path.join(stateTransitionDir(workspaceRoot), `${id}.json`);
}
function cognitiveFileChangePath(workspaceRoot, id) {
    return path.join((0, paths_js_1.contoraRoot)(workspaceRoot), exports.COGNITIVE_FILE_CHANGES_DIR, `${id}.json`);
}
function evidencePath(workspaceRoot, candidateId) {
    return path.join((0, paths_js_1.contoraRoot)(workspaceRoot), exports.EVIDENCE_DIR, `${candidateId}.json`);
}
function pendingDecisionsDir(workspaceRoot) {
    return path.join((0, paths_js_1.contoraRoot)(workspaceRoot), exports.PENDING_DECISIONS_DIR);
}
function pendingDecisionPath(workspaceRoot, id) {
    return path.join(pendingDecisionsDir(workspaceRoot), `${id}.json`);
}
function decisionEvolutionGraphPath(workspaceRoot) {
    return path.join((0, paths_js_1.contoraRoot)(workspaceRoot), exports.EVOLUTION_DIR, exports.DECISION_EVOLUTION_GRAPH_FILE);
}
