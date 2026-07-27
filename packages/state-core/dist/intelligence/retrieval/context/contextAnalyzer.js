"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.analyzeProjectContext = analyzeProjectContext;
const intentClassifier_js_1 = require("./intentClassifier.js");
const entityExtractor_js_1 = require("./entityExtractor.js");
function riskOf(domains, intent) {
    if (domains.some((d) => d === 'security' || d === 'database' || d === 'authentication')) {
        return 'high';
    }
    if (intent === 'design' || domains.includes('deployment') || domains.includes('architecture')) {
        return 'medium';
    }
    return 'low';
}
function analyzeProjectContext(request) {
    const tc = request.taskContext ?? {};
    const files = [
        ...new Set([...(tc.files ?? []), ...(tc.changedFiles ?? [])].map((f) => f.replace(/\\/g, '/'))),
    ];
    const text = tc.text ?? '';
    const operation = request.intent ?? (0, intentClassifier_js_1.classifyIntent)(text, files);
    const domains = (0, entityExtractor_js_1.extractDomains)(files, text);
    const modules = (0, entityExtractor_js_1.extractModules)(files);
    const entities = (0, entityExtractor_js_1.extractEntities)(files, text);
    const signals = [];
    if (files.length) {
        signals.push(`files:${files.length}`);
    }
    if (domains.length) {
        signals.push(`domains:${domains.join(',')}`);
    }
    if (operation !== 'unknown') {
        signals.push(`op:${operation}`);
    }
    if (request.mode) {
        signals.push(`mode:${request.mode}`);
    }
    return {
        domains: domains.length ? domains : files.length ? ['other'] : [],
        entities,
        modules,
        operation,
        risk: riskOf(domains, operation),
        signals,
    };
}
