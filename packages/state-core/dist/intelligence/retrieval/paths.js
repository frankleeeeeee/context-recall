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
exports.CONSTRAINTS_DIR = exports.RETRIEVAL_DIR = void 0;
exports.retrievalRoot = retrievalRoot;
exports.retrievalIndexDir = retrievalIndexDir;
exports.decisionIndexPath = decisionIndexPath;
exports.entityIndexPath = entityIndexPath;
exports.evolutionIndexPath = evolutionIndexPath;
exports.retrievalCacheDir = retrievalCacheDir;
exports.retrievalLogDir = retrievalLogDir;
exports.constraintsDir = constraintsDir;
exports.constraintPath = constraintPath;
const path = __importStar(require("node:path"));
const paths_js_1 = require("../paths.js");
exports.RETRIEVAL_DIR = 'retrieval';
exports.CONSTRAINTS_DIR = 'constraints';
function retrievalRoot(workspaceRoot) {
    return path.join((0, paths_js_1.contoraRoot)(workspaceRoot), exports.RETRIEVAL_DIR);
}
function retrievalIndexDir(workspaceRoot) {
    return path.join(retrievalRoot(workspaceRoot), 'index');
}
function decisionIndexPath(workspaceRoot) {
    return path.join(retrievalIndexDir(workspaceRoot), 'decision-index.json');
}
function entityIndexPath(workspaceRoot) {
    return path.join(retrievalIndexDir(workspaceRoot), 'entity-index.json');
}
function evolutionIndexPath(workspaceRoot) {
    return path.join(retrievalIndexDir(workspaceRoot), 'evolution-index.json');
}
function retrievalCacheDir(workspaceRoot) {
    return path.join(retrievalRoot(workspaceRoot), 'cache');
}
function retrievalLogDir(workspaceRoot) {
    return path.join(retrievalRoot(workspaceRoot), 'retrieval-log');
}
function constraintsDir(workspaceRoot) {
    return path.join((0, paths_js_1.contoraRoot)(workspaceRoot), exports.CONSTRAINTS_DIR);
}
function constraintPath(workspaceRoot, id) {
    return path.join(constraintsDir(workspaceRoot), `${id}.json`);
}
