"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.shouldCreatePending = exports.scoreTransition = exports.PENDING_SCORE_THRESHOLD = exports.DOMAIN_SCORE = void 0;
exports.domainLabel = domainLabel;
exports.fingerprintDomains = fingerprintDomains;
const node_crypto_1 = require("node:crypto");
var decisionScore_js_1 = require("./decisionScore.js");
Object.defineProperty(exports, "DOMAIN_SCORE", { enumerable: true, get: function () { return decisionScore_js_1.DOMAIN_SCORE; } });
Object.defineProperty(exports, "PENDING_SCORE_THRESHOLD", { enumerable: true, get: function () { return decisionScore_js_1.PENDING_SCORE_THRESHOLD; } });
Object.defineProperty(exports, "scoreTransition", { enumerable: true, get: function () { return decisionScore_js_1.scoreTransition; } });
Object.defineProperty(exports, "shouldCreatePending", { enumerable: true, get: function () { return decisionScore_js_1.shouldCreatePendingByScore; } });
function domainLabel(value) {
    if (value == null) {
        return 'none';
    }
    if (typeof value === 'string') {
        return value;
    }
    if (typeof value.type === 'string' && value.type.trim()) {
        return value.type.trim();
    }
    return JSON.stringify(value);
}
function fingerprintDomains(domains) {
    const keys = Object.keys(domains).sort();
    const payload = keys.map((k) => `${k}:${domainLabel(domains[k] ?? null)}`);
    return (0, node_crypto_1.createHash)('sha256').update(payload.join('|')).digest('hex').slice(0, 16);
}
