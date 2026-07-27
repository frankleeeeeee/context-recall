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
exports.ReviewManager = void 0;
exports.toSpecReviewStatus = toSpecReviewStatus;
exports.fromSpecReviewStatus = fromSpecReviewStatus;
exports.createReviewManager = createReviewManager;
/**
 * Review Manager (V2 §十) — Candidate → Pending Decision → User Review.
 * Spec status names: detected → pending → accepted → ignored
 * Storage keeps waiting_review / committed for backward compatibility.
 */
const io_js_1 = require("../../dimensions/io.js");
const path = __importStar(require("node:path"));
const paths_js_1 = require("../../paths.js");
const commitManager_js_1 = require("../commitManager.js");
function toSpecReviewStatus(status) {
    switch (status) {
        case 'detected':
            return 'detected';
        case 'pending':
        case 'waiting_review':
            return 'pending';
        case 'accepted':
        case 'committed':
            return 'accepted';
        case 'ignored':
            return 'ignored';
        case 'edited':
            return 'edited';
        default:
            return 'pending';
    }
}
function fromSpecReviewStatus(status) {
    switch (status) {
        case 'detected':
            return 'detected';
        case 'pending':
            return 'waiting_review';
        case 'accepted':
            return 'committed';
        case 'ignored':
            return 'ignored';
        case 'edited':
            return 'edited';
        case 'waiting_review':
            return 'waiting_review';
        case 'committed':
            return 'committed';
        default:
            return 'waiting_review';
    }
}
async function persistDetectedCandidate(workspaceRoot, candidate) {
    const dir = path.join((0, paths_js_1.contoraRoot)(workspaceRoot), 'lifecycle', 'observed-candidates');
    await (0, io_js_1.writeJsonFile)(path.join(dir, `${candidate.id}.json`), {
        ...candidate,
        review_status: 'detected',
    });
}
class ReviewManager {
    workspaceRoot;
    constructor(workspaceRoot) {
        this.workspaceRoot = workspaceRoot;
    }
    /** Persist observe-tier as detected (not yet in user review queue). */
    async recordDetected(candidate) {
        await persistDetectedCandidate(this.workspaceRoot, candidate);
    }
    /** Enqueue a pending decision for human review (status = pending / waiting_review). */
    async enqueue(pending) {
        const next = {
            ...pending,
            status: pending.status === 'detected' ? 'detected' : 'waiting_review',
            updated_at: new Date().toISOString(),
        };
        await (0, commitManager_js_1.writePendingDecision)(this.workspaceRoot, next);
        return next;
    }
    /** Promote detected → pending (waiting_review). */
    async promoteToPending(pendingId) {
        const p = await (0, commitManager_js_1.readPendingDecision)(this.workspaceRoot, pendingId);
        if (!p || (p.status !== 'detected' && p.status !== 'waiting_review')) {
            return p;
        }
        const next = {
            ...p,
            status: 'waiting_review',
            updated_at: new Date().toISOString(),
        };
        await (0, commitManager_js_1.writePendingDecision)(this.workspaceRoot, next);
        return next;
    }
    async listPending(status = 'pending') {
        if (status === 'all') {
            return (0, commitManager_js_1.listPendingDecisions)(this.workspaceRoot, 'all');
        }
        const storage = fromSpecReviewStatus(status);
        const primary = await (0, commitManager_js_1.listPendingDecisions)(this.workspaceRoot, storage);
        // Also match legacy alias when asking for pending
        if (storage === 'waiting_review') {
            const detected = await (0, commitManager_js_1.listPendingDecisions)(this.workspaceRoot, 'detected');
            return [...primary, ...detected.filter((d) => d.status === 'detected')].sort((a, b) => b.created_at.localeCompare(a.created_at));
        }
        if (storage === 'committed') {
            const accepted = await (0, commitManager_js_1.listPendingDecisions)(this.workspaceRoot, 'accepted');
            return [...primary, ...accepted];
        }
        return primary;
    }
    async get(pendingId) {
        return (0, commitManager_js_1.readPendingDecision)(this.workspaceRoot, pendingId);
    }
    async accept(input) {
        return (0, commitManager_js_1.commitPendingDecision)(this.workspaceRoot, input);
    }
    async ignore(pendingId) {
        return (0, commitManager_js_1.ignorePendingDecision)(this.workspaceRoot, pendingId);
    }
}
exports.ReviewManager = ReviewManager;
function createReviewManager(workspaceRoot) {
    return new ReviewManager(workspaceRoot);
}
