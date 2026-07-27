"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.classifyIntent = classifyIntent;
function classifyIntent(text, files) {
    const t = (text ?? '').toLowerCase();
    if (/debug|fix|bug|error|fail|crash/.test(t)) {
        return 'debug';
    }
    if (/explain|why|how does|what is/.test(t)) {
        return 'explain';
    }
    if (/design|architect|propose|plan/.test(t)) {
        return 'design';
    }
    if (/review|audit|check/.test(t)) {
        return 'review';
    }
    if (/add|implement|modify|change|migrate|update|refactor|build/.test(t) || files.length) {
        return 'modify';
    }
    return 'unknown';
}
