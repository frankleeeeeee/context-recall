import { commitPendingDecision, getDecisionEvolution, ignorePendingDecision, inspectPendingDecisions, mergeSupersededDecisions, reviewDecision, runCognitiveKernel, runDecisionEvolutionDetect, syncCognitiveInteractionLayer, publishGitWorkingTreeChanges, } from '@contora/state-core';
export const DECISION_EVOLUTION_USAGE = `Contorium decisions — Decision Evolution Pipeline

  contorium decisions pending [path] [--json]
  contorium decisions detect [path] [--force] [--ai] [--json]
  contorium decisions commit|accept <pending-id|index> [path] [--decision "…"] [--why "…"]
      (Accept Decision — Reasoning State, not a Git commit)
  contorium decisions ignore <pending-id|index> [path]
  contorium decisions review [pending-id] [path] [--json]
  contorium decisions evolution [path] [--json]
  contorium decisions history [path] [--json]
  contorium decisions stale [path] [--json]
  contorium decisions merge <old-id> <new-id> [path]

  Without a subcommand, lists ADR decision center (CIL).
`;
function hasFlag(name) {
    return process.argv.includes(name);
}
function flagValue(name) {
    const idx = process.argv.indexOf(name);
    if (idx < 0) {
        return undefined;
    }
    const v = process.argv[idx + 1];
    return v && !v.startsWith('--') ? v : undefined;
}
async function resolvePendingId(root, token) {
    const list = await inspectPendingDecisions(root, 'waiting_review');
    if (/^\d+$/.test(token)) {
        const idx = Number(token) - 1;
        const item = list.pending[idx];
        if (!item) {
            throw new Error(`No pending decision at index ${token} (1-based)`);
        }
        return item.id;
    }
    return token;
}
/** Handle: contorium decisions <pending|detect|commit|ignore|evolution|review|stale|merge> */
export async function cmdDecisionEvolution(root, sub) {
    switch (sub) {
        case 'pending': {
            const result = await inspectPendingDecisions(root, 'waiting_review');
            if (!result.count) {
                console.log('No pending decisions awaiting review.');
            }
            else {
                console.log(`Pending Decisions (${result.count}):\n`);
                result.pending.forEach((p, i) => {
                    console.log(`${i + 1}. [${p.id}] ${p.generatedSummary.decision}\n` +
                        `   ${p.trigger} · ${p.severity} · score ${p.score} · confidence ${p.confidence.toFixed(2)}\n` +
                        `   why: ${p.generatedSummary.possibleWhy}\n`);
                });
            }
            if (hasFlag('--json')) {
                console.log(JSON.stringify(result, null, 2));
            }
            return;
        }
        case 'review': {
            const token = process.argv[4];
            let pendingId;
            if (token && !token.startsWith('--') && !/^[.]|[\\/]/.test(token) && token !== root) {
                try {
                    pendingId = await resolvePendingId(root, token);
                }
                catch {
                    pendingId = token;
                }
            }
            const result = await reviewDecision(root, pendingId);
            if (!result.pending) {
                console.log('No pending decision to review.');
            }
            else {
                const p = result.pending;
                console.log(`Review: ${p.generatedSummary.decision}`);
                console.log(`  id: ${p.id} · ${p.severity} · ${p.domain}`);
                console.log(`  why: ${p.generatedSummary.possibleWhy}`);
                console.log(`  queue: ${result.queue.length} waiting`);
            }
            if (hasFlag('--json')) {
                console.log(JSON.stringify(result, null, 2));
            }
            return;
        }
        case 'detect':
        case 'evolve': {
            await publishGitWorkingTreeChanges(root, 'cli').catch(() => []);
            const result = await runDecisionEvolutionDetect(root, {
                source: 'cli',
                force: hasFlag('--force'),
                enhanceWithAi: hasFlag('--ai'),
                checkTaskBoundary: true,
            });
            console.log(result.skipped
                ? `Decision Evolution: skipped (${result.reason ?? 'unchanged'})`
                : `Decision Evolution: ${result.transitions.length} transition(s), ${result.pending.length} pending`);
            for (const p of result.pending) {
                console.log(`  · [${p.severity}] ${p.id}: ${p.generatedSummary.decision}`);
            }
            if (hasFlag('--json')) {
                console.log(JSON.stringify(result, null, 2));
            }
            return;
        }
        case 'commit':
        case 'accept': {
            const token = process.argv[4];
            if (!token || token.startsWith('--')) {
                console.error('Usage: contorium decisions accept|commit <pending-id|index> [path]');
                process.exit(1);
            }
            const pending_id = await resolvePendingId(root, token);
            const result = await commitPendingDecision(root, {
                pending_id,
                decision: flagValue('--decision'),
                why: flagValue('--why'),
                source: 'cli',
            });
            console.log(`Accepted ${result.pending_id} → ${result.decision_id}`);
            console.log(result.adr_path);
            return;
        }
        case 'ignore': {
            const token = process.argv[4];
            if (!token || token.startsWith('--')) {
                console.error('Usage: contorium decisions ignore <pending-id|index> [path]');
                process.exit(1);
            }
            const pending_id = await resolvePendingId(root, token);
            const result = await ignorePendingDecision(root, pending_id);
            if (!result) {
                console.error(`Could not ignore ${pending_id}`);
                process.exit(1);
            }
            console.log(`Ignored ${pending_id}`);
            return;
        }
        case 'evolution':
        case 'history': {
            const result = await getDecisionEvolution(root);
            const edges = result.graph?.edges?.length ?? 0;
            const waiting = result.pending_waiting.length;
            console.log(`Decision Evolution: ${edges} accept edge(s), ${waiting} waiting review` +
                (result.project_state ? ` · fingerprint ${result.project_state.fingerprint}` : ''));
            for (const e of result.graph?.edges ?? []) {
                const chain = e.from || e.to
                    ? `${e.from ?? e.from_state ?? '?'} → ${e.to ?? e.to_state ?? '?'}`
                    : e.domain;
                const fromAdr = e.from_decision_id ? ` (from ${e.from_decision_id})` : '';
                console.log(`  ${e.at.slice(0, 10)} · ${chain} → ${e.to_decision_id}${fromAdr}`);
            }
            if (hasFlag('--json')) {
                console.log(JSON.stringify(result, null, 2));
            }
            return;
        }
        case 'stale': {
            await syncCognitiveInteractionLayer(root, 'cli').catch(() => undefined);
            const out = await runCognitiveKernel(root, { mode: 'review' });
            const result = out.result;
            if (result.formatted?.length) {
                for (const line of result.formatted) {
                    console.log(line);
                }
            }
            else {
                console.log(result.answer ?? 'No stale / invalidated decisions in review queue.');
            }
            if (hasFlag('--json')) {
                console.log(JSON.stringify(out.result, null, 2));
            }
            return;
        }
        case 'merge': {
            const oldId = process.argv[4];
            const newId = process.argv[5];
            if (!oldId || !newId || oldId.startsWith('--') || newId.startsWith('--')) {
                console.error('Usage: contorium decisions merge <old-adr-id> <new-adr-id> [path]');
                process.exit(1);
            }
            const result = await mergeSupersededDecisions(root, oldId, newId);
            console.log(`Merged: ${result.old_id} superseded by ${result.new_id}`);
            return;
        }
        default:
            console.error(DECISION_EVOLUTION_USAGE);
            process.exit(1);
    }
}
export function isDecisionEvolutionSub(sub) {
    return (sub === 'pending' ||
        sub === 'detect' ||
        sub === 'evolve' ||
        sub === 'commit' ||
        sub === 'accept' ||
        sub === 'ignore' ||
        sub === 'evolution' ||
        sub === 'history' ||
        sub === 'review' ||
        sub === 'stale' ||
        sub === 'merge');
}
