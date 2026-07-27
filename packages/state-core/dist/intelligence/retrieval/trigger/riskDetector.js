"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.detectHighRiskDomains = detectHighRiskDomains;
exports.isHighRiskContext = isHighRiskContext;
exports.isActionIntent = isActionIntent;
exports.isLowSignalIntent = isLowSignalIntent;
const HIGH_RISK_DOMAINS = new Set([
    'database',
    'authentication',
    'auth',
    'security',
    'architecture',
    'deployment',
    'migration',
]);
const ACTION_INTENTS = new Set(['modify', 'debug', 'design', 'review']);
const LOW_SIGNAL_INTENTS = new Set(['explain']);
function detectHighRiskDomains(domains) {
    return domains.filter((d) => HIGH_RISK_DOMAINS.has(d));
}
function isHighRiskContext(ctx) {
    return ctx.risk === 'high' || detectHighRiskDomains(ctx.domains).length > 0;
}
function isActionIntent(intent) {
    return ACTION_INTENTS.has(intent);
}
function isLowSignalIntent(intent) {
    return LOW_SIGNAL_INTENTS.has(intent);
}
