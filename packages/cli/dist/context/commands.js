/**
 * CLI — Retrieval Intelligence (`contorium context …`)
 * Builds minimal correct project context for AI work (read-only).
 */
import { explainRetrieval, formatContextMarkdown, rebuildAllRetrievalIndexes, retrieveContext, retrieveConstraintsContext, retrieveDecisionContext, } from '@contora/state-core';
export const CONTEXT_USAGE = `Contorium context — Retrieval Intelligence

  contorium context build [path] [--task "…"] [--mode context|execution|handoff|intelligence|history]
      [--intent modify|debug|explain|design|review] [--budget N] [--json]
  contorium context inspect [path] [--task "…"] [--mode …] [--json]
  contorium context explain [path] [--task "…"] [--json]
  contorium context search [path] [--task "…"] [--json]
  contorium context decisions [path] [--task "…"] [--json]
  contorium context constraints [path] [--json]
  contorium context reindex [path] [--json]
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
function taskText() {
    return flagValue('--task') ?? flagValue('--query') ?? flagValue('-q');
}
function intentFlag() {
    const raw = (flagValue('--intent') ?? 'modify').toLowerCase();
    if (raw === 'modify' ||
        raw === 'debug' ||
        raw === 'explain' ||
        raw === 'design' ||
        raw === 'review' ||
        raw === 'unknown') {
        return raw;
    }
    return 'modify';
}
function modeFlag() {
    const raw = (flagValue('--mode') ?? 'context').toLowerCase();
    if (raw === 'context' ||
        raw === 'handoff' ||
        raw === 'intelligence' ||
        raw === 'history' ||
        raw === 'execution') {
        return raw;
    }
    return 'context';
}
function budgetFlag() {
    const raw = flagValue('--budget');
    if (!raw) {
        return undefined;
    }
    const n = Number(raw);
    return Number.isFinite(n) && n > 0 ? Math.floor(n) : undefined;
}
export async function cmdContext(root, sub) {
    const task = taskText();
    const intent = intentFlag();
    const mode = modeFlag();
    const budget = budgetFlag();
    switch (sub) {
        case 'build':
        case 'inspect': {
            const pkg = await retrieveContext(root, {
                source: 'cli',
                mode,
                intent,
                taskContext: { text: task },
                budget,
            });
            if (hasFlag('--json')) {
                console.log(JSON.stringify(pkg, null, 2));
                return;
            }
            console.log(pkg.markdown.endsWith('\n') ? pkg.markdown : `${pkg.markdown}\n`);
            console.error(`[context] mode=${mode} · ${pkg.items.length} items · domains=${pkg.project_context.domains.join(',') || '—'} · ~${pkg.budget.used_estimate}/${pkg.budget.limit} tokens`);
            return;
        }
        case 'explain': {
            const explained = await explainRetrieval(root, {
                source: 'cli',
                mode,
                intent: intent === 'modify' ? 'explain' : intent,
                taskContext: { text: task },
            });
            if (hasFlag('--json')) {
                console.log(JSON.stringify(explained, null, 2));
                return;
            }
            console.log('Why these items were included:\n');
            for (const row of explained.included) {
                console.log(`- [${row.type}] ${row.id} (score ${row.score})\n  ${row.reason}`);
            }
            if (!explained.included.length) {
                console.log('(none)');
            }
            return;
        }
        case 'search': {
            const pkg = await retrieveContext(root, {
                source: 'cli',
                mode: 'history',
                intent: 'explain',
                taskContext: { text: task ?? 'search project intelligence' },
                budget: budget ?? 2000,
            });
            if (hasFlag('--json')) {
                console.log(JSON.stringify({ items: pkg.items, plan: pkg.plan }, null, 2));
                return;
            }
            for (const item of pkg.items) {
                console.log(`[${item.type}] ${item.title}${item.domain ? ` · ${item.domain}` : ''}`);
                if (item.body) {
                    console.log(`  ${item.body.slice(0, 160)}${item.body.length > 160 ? '…' : ''}`);
                }
            }
            if (!pkg.items.length) {
                console.log('No matching project intelligence.');
            }
            return;
        }
        case 'decisions': {
            const pkg = await retrieveDecisionContext(root, {
                source: 'cli',
                intent: 'explain',
                taskContext: { text: task ?? 'decision context' },
                budget,
            });
            if (hasFlag('--json')) {
                console.log(JSON.stringify(pkg, null, 2));
                return;
            }
            console.log(formatContextMarkdown(pkg.project_context, pkg.items));
            return;
        }
        case 'constraints': {
            const result = await retrieveConstraintsContext(root, {
                source: 'cli',
                taskContext: { text: task },
            });
            if (hasFlag('--json')) {
                console.log(JSON.stringify(result, null, 2));
                return;
            }
            console.log(result.markdown.endsWith('\n') ? result.markdown : `${result.markdown}\n`);
            return;
        }
        case 'reindex': {
            const indexes = await rebuildAllRetrievalIndexes(root);
            if (hasFlag('--json')) {
                console.log(JSON.stringify(indexes, null, 2));
                return;
            }
            console.log(`Rebuilt indexes: decisions=${Object.keys(indexes.decision.by_id).length} · entities=${Object.keys(indexes.entity.by_entity).length} · evolution_edges=${indexes.evolution.edge_count}`);
            return;
        }
        case 'help':
        case undefined:
        case '':
            console.log(CONTEXT_USAGE);
            return;
        default:
            console.error(`Unknown context subcommand: ${sub}`);
            console.log(CONTEXT_USAGE);
            process.exitCode = 1;
    }
}
