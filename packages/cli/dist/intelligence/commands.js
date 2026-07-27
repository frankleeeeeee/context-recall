/**
 * CLI — Project Intelligence summary (`contorium inspect` · `contorium explain`)
 * 优化.md: git-status-like inspect + domain explain (not retrieval-only).
 */
import { inspectPendingDecisions, listConstraints, readDecisionIndex, readDecisionEvolutionGraph, readKnowledgeLifecycle, readProjectState, readAllAdrRecords, domainLabel, } from '@contora/state-core';
export const INTELLIGENCE_USAGE = `Contorium inspect — Project Intelligence status (like git status)

  contorium inspect [path] [--json]
  contorium explain <topic> [path] [--json]

PIL inspect targets (unchanged):
  contorium inspect state|intent|decision|timeline|… [path]
`;
const PIL_INSPECT_TARGETS = new Set([
    'state',
    'intent',
    'decision',
    'timeline',
    'graph',
    'confidence',
    'impact',
    'evolution',
    'provenance',
    'health',
    'why',
    'handoff',
]);
export function isPilInspectTarget(topic) {
    return !!topic && PIL_INSPECT_TARGETS.has(topic.toLowerCase());
}
function hasFlag(name) {
    return process.argv.includes(name);
}
function formatAge(iso) {
    if (!iso) {
        return '—';
    }
    const t = Date.parse(iso);
    if (!Number.isFinite(t)) {
        return '—';
    }
    const mins = Math.max(0, Math.floor((Date.now() - t) / 60_000));
    if (mins < 2) {
        return 'just now';
    }
    if (mins < 60) {
        return `${mins} minutes ago`;
    }
    const hours = Math.floor(mins / 60);
    if (hours < 48) {
        return `${hours} hour${hours === 1 ? '' : 's'} ago`;
    }
    const days = Math.floor(hours / 24);
    return `${days} day${days === 1 ? '' : 's'} ago`;
}
function resolveDomain(topic) {
    const t = topic.toLowerCase().trim();
    if (t.includes('postgres') || t.includes('mysql') || t.includes('sqlite') || t === 'db') {
        return 'database';
    }
    if (t.includes('auth') || t.includes('jwt') || t.includes('oauth')) {
        return 'authentication';
    }
    if (t.includes('deploy') || t.includes('docker') || t.includes('k8s')) {
        return 'deployment';
    }
    if (t.includes('arch')) {
        return 'architecture';
    }
    return t;
}
export async function buildProjectInspectReport(workspaceRoot) {
    const [pending, lifecycle, decisionIdx, evolutionGraph, constraints, projectState,] = await Promise.all([
        inspectPendingDecisions(workspaceRoot, 'waiting_review'),
        readKnowledgeLifecycle(workspaceRoot).catch(() => null),
        readDecisionIndex(workspaceRoot).catch(() => null),
        readDecisionEvolutionGraph(workspaceRoot).catch(() => null),
        listConstraints(workspaceRoot).catch(() => []),
        readProjectState(workspaceRoot).catch(() => null),
    ]);
    const decisionCount = decisionIdx ? Object.keys(decisionIdx.by_id).length : 0;
    const evolutionEdges = evolutionGraph?.edges?.length ?? 0;
    const constraintCount = constraints.length;
    const indexedTotal = decisionCount + evolutionEdges + constraintCount;
    let indexHealth = 'missing';
    if (decisionIdx?.schema) {
        indexHealth = indexedTotal > 0 ? 'healthy' : 'empty';
    }
    const lastIndexAt = [decisionIdx?.updated_at, evolutionGraph?.updated_at]
        .filter(Boolean)
        .sort()
        .pop();
    return {
        workspaceRoot,
        state: {
            label: projectState ? 'tracked' : 'not synced',
            fingerprint: projectState?.fingerprint,
        },
        pending_decisions: pending.count,
        retrieval: {
            ready: indexHealth === 'healthy',
            index_health: indexHealth,
            indexed: {
                decisions: decisionCount,
                evolution: evolutionEdges,
                constraints: constraintCount,
            },
            last_index_at: lastIndexAt,
        },
        context_coverage_pct: lifecycle?.health?.score ?? null,
        stale_decisions: lifecycle?.health?.stale_decisions ?? 0,
        review_queue: lifecycle?.review_queue?.length ?? 0,
    };
}
function printInspectReport(report) {
    console.log('Project Intelligence\n');
    console.log(`State:\n  ${report.state.label}${report.state.fingerprint ? ` (${report.state.fingerprint.slice(0, 12)}…)` : ''}\n`);
    console.log(`Pending Decisions:\n  ${report.pending_decisions}${report.pending_decisions ? ' waiting review' : ''}\n`);
    console.log(`Retrieval:\n  ${report.retrieval.ready ? 'ready' : report.retrieval.index_health === 'empty' ? 'indexes empty — run contorium context reindex' : 'not ready'}\n`);
    console.log('Indexed:');
    console.log(`  Decisions     ${report.retrieval.indexed.decisions}`);
    console.log(`  Evolution     ${report.retrieval.indexed.evolution}`);
    console.log(`  Constraints   ${report.retrieval.indexed.constraints}`);
    if (report.retrieval.last_index_at) {
        console.log(`\nLast Index:\n  ${formatAge(report.retrieval.last_index_at)}`);
    }
    console.log('');
    if (report.context_coverage_pct != null) {
        console.log(`Context Coverage:\n  ${report.context_coverage_pct}%\n`);
    }
    console.log(`Stale:\n  ${report.stale_decisions}`);
    if (report.review_queue > 0) {
        console.log(`Review Queue:\n  ${report.review_queue}`);
    }
    console.log('');
}
export async function cmdProjectInspect(root) {
    const report = await buildProjectInspectReport(root);
    if (hasFlag('--json')) {
        console.log(JSON.stringify(report, null, 2));
        return;
    }
    printInspectReport(report);
}
export async function buildProjectExplainReport(workspaceRoot, topic) {
    const domain = resolveDomain(topic);
    const needle = topic.toLowerCase();
    const [projectState, adrs, graph, constraints] = await Promise.all([
        readProjectState(workspaceRoot).catch(() => null),
        readAllAdrRecords(workspaceRoot).catch(() => []),
        readDecisionEvolutionGraph(workspaceRoot).catch(() => null),
        listConstraints(workspaceRoot).catch(() => []),
    ]);
    const domainState = projectState?.domains?.[domain];
    const current = domainState && typeof domainState === 'object' && 'type' in domainState
        ? String(domainState.type ?? domainLabel(domainState))
        : domainState
            ? domainLabel(domainState)
            : undefined;
    const matchingAdrs = adrs
        .filter((a) => a.status !== 'superseded' && a.status !== 'deprecated')
        .filter((a) => {
        const blob = `${a.title} ${a.reason} ${a.state_transition?.domain ?? ''}`.toLowerCase();
        return (a.state_transition?.domain === domain ||
            blob.includes(needle) ||
            blob.includes(domain));
    })
        .sort((a, b) => (b.confidence ?? 0) - (a.confidence ?? 0));
    const best = matchingAdrs[0];
    const evolution = [];
    for (const edge of [...(graph?.edges ?? [])].reverse()) {
        if (edge.domain && edge.domain !== domain && !needle.includes(edge.domain)) {
            continue;
        }
        const from = edge.from ?? edge.from_state ?? '?';
        const to = edge.to ?? edge.to_state ?? '?';
        const line = `${from} → ${to}`;
        if (!evolution.includes(line)) {
            evolution.push(line);
        }
        if (evolution.length >= 4) {
            break;
        }
    }
    const domainConstraints = constraints
        .filter((c) => c.domain === domain ||
        c.scope?.toLowerCase().includes(domain) ||
        c.constraint.toLowerCase().includes(needle))
        .map((c) => c.constraint)
        .slice(0, 5);
    return {
        workspaceRoot,
        topic,
        domain,
        current,
        why: best?.reason,
        decision: best ? { id: best.id, title: best.title } : undefined,
        evolution: evolution.length ? evolution : undefined,
        constraints: domainConstraints.length ? domainConstraints : undefined,
    };
}
function printExplainReport(report) {
    console.log(`${report.topic} (${report.domain})\n`);
    if (report.current) {
        console.log(`Current:\n  ${report.current}\n`);
    }
    if (report.decision) {
        console.log(`Decision:\n  ${report.decision.id} — ${report.decision.title}\n`);
    }
    if (report.why) {
        console.log(`Why:\n  ${report.why}\n`);
    }
    if (report.evolution?.length) {
        console.log('Evolution:');
        for (const line of report.evolution) {
            console.log(`  ${line}`);
        }
        console.log('');
    }
    if (report.constraints?.length) {
        console.log('Constraint:');
        for (const c of report.constraints) {
            console.log(`  ${c}`);
        }
        console.log('');
    }
    if (!report.current && !report.decision && !report.evolution?.length && !report.constraints?.length) {
        console.log('No recorded project intelligence for this topic yet.');
        console.log('Try: contorium decisions detect · contorium context build --task "…"');
    }
}
export async function cmdProjectExplain(root, topic) {
    const report = await buildProjectExplainReport(root, topic);
    if (hasFlag('--json')) {
        console.log(JSON.stringify(report, null, 2));
        return;
    }
    printExplainReport(report);
}
