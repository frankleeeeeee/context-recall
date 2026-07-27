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
exports.generatePendingSummary = generatePendingSummary;
exports.enhancePendingSummaryWithAi = enhancePendingSummaryWithAi;
const fingerprint_js_1 = require("./fingerprint.js");
/**
 * Rule-based pending decision summary.
 * LLM may polish Explain/Summarize only — never decide (优化.md Step 6).
 */
function generatePendingSummary(event) {
    const before = (0, fingerprint_js_1.domainLabel)(event.before);
    const after = (0, fingerprint_js_1.domainLabel)(event.after);
    const domain = event.domain;
    const decision = before === 'none'
        ? `Adopt ${after} for ${domain}`
        : after === 'none'
            ? `Remove ${before} from ${domain}`
            : `Migrate ${domain}: ${before} → ${after}`;
    const possibleWhy = domain === 'database'
        ? 'Support scalability, concurrency, or operational requirements'
        : domain === 'authentication'
            ? 'Align auth model with security or product requirements'
            : domain === 'cache'
                ? 'Improve latency or reduce backend load'
                : domain === 'deployment'
                    ? 'Stabilize delivery or runtime packaging'
                    : domain === 'dependency'
                        ? 'Update toolchain or library surface'
                        : 'Architectural state change observed in the workspace';
    const alternatives = before !== 'none' && after !== 'none' ? [before, 'keep previous approach'] : before !== 'none' ? [before] : [];
    const tradeoffs = domain === 'database'
        ? ['Migration effort', 'Operational complexity']
        : domain === 'authentication'
            ? ['Session/token migration', 'Client compatibility']
            : ['Regression risk', 'Documentation drift'];
    const impact = [
        domain,
        ...event.affectedFiles.slice(0, 4).map((f) => f.replace(/\\/g, '/')),
    ];
    return {
        decision,
        possibleWhy,
        alternatives,
        tradeoffs,
        impact,
    };
}
/**
 * Optional LLM polish — facts already fixed; model only Explains / Summarizes.
 * Uses ask_enhance module when enabled; never invents a decision.
 */
async function enhancePendingSummaryWithAi(workspaceRoot, event, base) {
    try {
        const { aiGenerate } = await Promise.resolve().then(() => __importStar(require('../../ai/runtime.js')));
        const before = (0, fingerprint_js_1.domainLabel)(event.before);
        const after = (0, fingerprint_js_1.domainLabel)(event.after);
        const prompt = [
            'Based on this confirmed project state transition, polish the summary.',
            'Do NOT invent a new decision. Do NOT claim authority. Only explain/summarize.',
            '',
            `Domain: ${event.domain}`,
            `Before: ${before}`,
            `After: ${after}`,
            `Affected files: ${event.affectedFiles.slice(0, 8).join(', ') || '(none)'}`,
            '',
            'Current draft:',
            `Decision: ${base.decision}`,
            `Possible Why: ${base.possibleWhy}`,
            `Alternatives: ${base.alternatives.join('; ') || '(none)'}`,
            `Tradeoffs: ${base.tradeoffs.join('; ') || '(none)'}`,
            '',
            'Return JSON only:',
            '{"decision":"...","possibleWhy":"...","alternatives":["..."],"tradeoffs":["..."]}',
        ].join('\n');
        const out = await aiGenerate(workspaceRoot, 'ask_enhance', prompt, `pending:${event.id}:${event.domain}`);
        if (!out?.text) {
            return base;
        }
        const jsonMatch = out.text.match(/\{[\s\S]*\}/);
        if (!jsonMatch) {
            return { ...base, possibleWhy: out.text.trim().slice(0, 400) || base.possibleWhy, llm_enhanced: true };
        }
        const parsed = JSON.parse(jsonMatch[0]);
        return {
            decision: typeof parsed.decision === 'string' && parsed.decision.trim() ? parsed.decision.trim() : base.decision,
            possibleWhy: typeof parsed.possibleWhy === 'string' && parsed.possibleWhy.trim()
                ? parsed.possibleWhy.trim()
                : base.possibleWhy,
            alternatives: Array.isArray(parsed.alternatives)
                ? parsed.alternatives.map(String).filter(Boolean)
                : base.alternatives,
            tradeoffs: Array.isArray(parsed.tradeoffs)
                ? parsed.tradeoffs.map(String).filter(Boolean)
                : base.tradeoffs,
            impact: base.impact,
            llm_enhanced: true,
        };
    }
    catch {
        return base;
    }
}
