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
exports.listConstraints = listConstraints;
exports.writeConstraint = writeConstraint;
exports.retrieveConstraints = retrieveConstraints;
/**
 * Constraint Retriever — .contora/constraints/ + soft signals from stale ADRs (V1 §7.3).
 */
const fs = __importStar(require("node:fs/promises"));
const path = __importStar(require("node:path"));
const io_js_1 = require("../../dimensions/io.js");
const eventStore_js_1 = require("../../../cil/eventStore.js");
const paths_js_1 = require("../paths.js");
const types_js_1 = require("../types.js");
async function listConstraints(workspaceRoot) {
    try {
        const dir = (0, paths_js_1.constraintsDir)(workspaceRoot);
        const files = await fs.readdir(dir);
        const out = [];
        for (const f of files) {
            if (!f.endsWith('.json')) {
                continue;
            }
            const raw = await (0, io_js_1.readJsonFile)(path.join(dir, f));
            if (raw?.schema === types_js_1.CONSTRAINT_SCHEMA && raw.active !== false) {
                out.push(raw);
            }
        }
        return out;
    }
    catch {
        return [];
    }
}
async function writeConstraint(workspaceRoot, constraint) {
    await (0, io_js_1.writeJsonFile)((0, paths_js_1.constraintPath)(workspaceRoot, constraint.id), {
        ...constraint,
        schema: types_js_1.CONSTRAINT_SCHEMA,
        active: constraint.active !== false,
        created_at: constraint.created_at ?? new Date().toISOString(),
    });
}
async function retrieveConstraints(workspaceRoot, ctx) {
    const stored = await listConstraints(workspaceRoot);
    const items = [];
    for (const c of stored) {
        if (c.domain &&
            ctx.domains.length &&
            !ctx.domains.includes(c.domain) &&
            ctx.risk !== 'high' &&
            c.severity !== 'critical') {
            continue;
        }
        const importance = c.severity === 'critical' ? 35 : c.severity === 'high' ? 28 : c.severity === 'medium' ? 22 : 18;
        items.push({
            id: c.id,
            type: 'constraint',
            title: c.constraint,
            body: c.reason ?? c.constraint,
            domain: c.domain ?? c.scope,
            importance,
            why_included: c.domain
                ? `constraint domain ${c.domain}`
                : c.scope
                    ? `constraint scope ${c.scope}`
                    : 'active project constraint',
            provenance: {
                source_kind: 'constraint',
                constraint_id: c.id,
                file: `.contora/constraints/${c.id}.json`,
            },
            meta: {
                severity: c.severity ?? 'medium',
                constraint_type: c.type ?? 'other',
                scope: c.scope,
            },
        });
    }
    const adrs = await (0, eventStore_js_1.readAllAdrRecords)(workspaceRoot).catch(() => []);
    for (const adr of adrs) {
        if (adr.freshness !== 'stale') {
            continue;
        }
        if (ctx.domains.length &&
            adr.state_transition?.domain &&
            !ctx.domains.includes(adr.state_transition.domain) &&
            ctx.risk !== 'high') {
            continue;
        }
        items.push({
            id: `stale_${adr.id}`,
            type: 'constraint',
            title: `Re-verify before relying on: ${adr.title}`,
            body: adr.reason,
            domain: adr.state_transition?.domain,
            stale: true,
            confidence: adr.confidence,
            importance: 20,
            why_included: 'lifecycle stale decision — treat as soft constraint',
            provenance: {
                source_kind: 'adr',
                decision_id: adr.id,
                file: `.contora/decisions/${adr.id}.json`,
            },
            meta: {
                severity: 'high',
                constraint_type: 'architecture',
                scope: adr.state_transition?.domain,
            },
        });
    }
    return items.slice(0, 16);
}
