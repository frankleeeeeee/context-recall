"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.extractDomains = extractDomains;
exports.extractModules = extractModules;
exports.extractEntities = extractEntities;
/**
 * Entity / module / domain extractors — rule-first (优化.md Context Analyzer).
 */
const DOMAIN_PATTERNS = [
    { domain: 'database', re: /database|prisma|schema\.prisma|migration|sql|postgres|sqlite|mongo|orm|repository/i },
    { domain: 'authentication', re: /auth|jwt|oauth|login|session|passport|permission/i },
    { domain: 'security', re: /security|encrypt|tls|secret|vault|csrf/i },
    { domain: 'deployment', re: /docker|k8s|kubernetes|terraform|deploy|ci\/cd|workflow/i },
    { domain: 'cache', re: /cache|redis|memcache/i },
    { domain: 'api_contract', re: /api\/|openapi|graphql|route|controller|endpoint/i },
    { domain: 'ui', re: /\.(tsx|jsx|vue|css|scss)$|components?\//i },
    { domain: 'architecture', re: /architecture|packages\/|monorepo|microservice/i },
];
function extractDomains(files, text) {
    const blob = `${files.join(' ')} ${text}`;
    const hit = new Set();
    for (const p of DOMAIN_PATTERNS) {
        if (p.re.test(blob)) {
            hit.add(p.domain);
        }
    }
    return [...hit];
}
function extractModules(files) {
    const mods = new Set();
    for (const f of files) {
        const n = f.replace(/\\/g, '/');
        const parts = n.split('/');
        if (parts[0] === 'packages' && parts[1]) {
            mods.add(parts[1]);
        }
        else if (parts[0] === 'src' && parts[1]) {
            mods.add(parts[1]);
        }
        else if (parts[0]) {
            mods.add(parts[0]);
        }
    }
    return [...mods].slice(0, 12);
}
function extractEntities(files, text) {
    const out = new Set();
    const blob = `${files.join(' ')} ${text}`;
    for (const m of blob.matchAll(/\b([A-Z][a-zA-Z0-9]{2,}|[a-z]+_[a-z]+)\b/g)) {
        const t = m[1];
        if (t.length > 2 && t.length < 40) {
            out.add(t.toLowerCase());
        }
    }
    for (const f of files) {
        const base = f.replace(/\\/g, '/').split('/').pop()?.replace(/\.[^.]+$/, '');
        if (base) {
            out.add(base.toLowerCase());
        }
    }
    return [...out].slice(0, 16);
}
