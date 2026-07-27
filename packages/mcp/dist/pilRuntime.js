import { z } from 'zod';
import { readStateJson, readWorkspaceStatus, readProjectBuiltState, readIntentGraphVNext, readGovernanceDecision, readDecisionProvenanceGraph, readProjectEvolutionTimeline, readProjectGraph, readConfidenceIndex, queryConfidenceIndex, readWhyLayer, readProjectIntelligenceHealth, deriveProjectIntelligenceHealth, readDecisionLog, loadTransferExportInput, buildTransferContextSnapshot, buildFullIntelligenceMarkdown, formatTransferContextMarkdown, toTransferContextPayload, estimateGovernanceTokens, getProjectHandoff, captureProjectFocus, captureProjectNote, captureProjectDecision, retrieveImpact, retrieveEvolution, retrieveProvenance, runDecisionEvolutionDetect, inspectPendingDecisions, getDecisionEvolution, commitPendingDecision, ignorePendingDecision, reviewDecision, publishGitWorkingTreeChanges, publishChangeEvent, retrieveContext, explainRetrieval, } from '@contora/state-core';
function textResult(data) {
    return {
        content: [{ type: 'text', text: JSON.stringify(data, null, 2) }],
    };
}
const workspaceRootSchema = z.object({
    workspaceRoot: z.string().optional().describe('Override workspace root; default auto-detect'),
});
const transferFormatSchema = workspaceRootSchema.extend({
    format: z
        .enum(['json', 'markdown'])
        .optional()
        .describe('Output format; default json with markdown companion'),
});
/**
 * Contorium v3.0 — PIL Runtime Contract for MCP.
 * Three capability groups: Capture · Inspect · Transfer
 * Legacy get_project_* / get_cognitive_snapshot tools remain as aliases.
 */
export function registerPilRuntimeTools(server, resolveRoot) {
    // ── Inspect ──────────────────────────────────────────────────────────────
    server.registerTool('inspect_state', {
        description: '[PIL · Inspect] Workspace state — state.json, status, built project state. Call first when grounding on current focus/stage. Prefer ask_project for NL questions.',
        inputSchema: workspaceRootSchema,
    }, async ({ workspaceRoot: override }) => {
        const root = override ? override : await resolveRoot();
        const [state, status, built] = await Promise.all([
            readStateJson(root),
            readWorkspaceStatus(root),
            readProjectBuiltState(root),
        ]);
        return textResult({
            workspaceRoot: root,
            found: !!(state || built),
            state,
            status,
            built_state: built,
        });
    });
    server.registerTool('inspect_intent', {
        description: '[PIL · Inspect · Prefer] vNext intent graph (.contora/intent/intent_graph.json). Prefer over legacy get_intent_graph / get_project_intent_graph.',
        inputSchema: workspaceRootSchema,
    }, async ({ workspaceRoot: override }) => {
        const root = override ? override : await resolveRoot();
        const graph = await readIntentGraphVNext(root);
        return textResult({ workspaceRoot: root, found: !!graph?.nodes?.length, intent_graph: graph });
    });
    server.registerTool('inspect_decision', {
        description: '[PIL · Inspect · Prefer] Decision provenance + governance decision + decision log. Prefer over get_decision_graph / get_project_decision for a full decision picture.',
        inputSchema: workspaceRootSchema,
    }, async ({ workspaceRoot: override }) => {
        const root = override ? override : await resolveRoot();
        const [decision, graph, log] = await Promise.all([
            readGovernanceDecision(root),
            readDecisionProvenanceGraph(root),
            readDecisionLog(root),
        ]);
        return textResult({
            workspaceRoot: root,
            found: !!(decision || graph?.nodes?.length || log?.entries?.length),
            decision,
            decision_graph: graph,
            decision_log: log,
        });
    });
    server.registerTool('inspect_timeline', {
        description: '[PIL · Inspect] Project evolution timeline (TIMELINE dimension).',
        inputSchema: workspaceRootSchema,
    }, async ({ workspaceRoot: override }) => {
        const root = override ? override : await resolveRoot();
        const timeline = await readProjectEvolutionTimeline(root);
        return textResult({
            workspaceRoot: root,
            found: !!(timeline?.events?.length),
            timeline,
        });
    });
    server.registerTool('inspect_graph', {
        description: '[PIL · Inspect] Change-neighborhood graph (.contora/graph.json).',
        inputSchema: workspaceRootSchema,
    }, async ({ workspaceRoot: override }) => {
        const root = override ? override : await resolveRoot();
        const graph = await readProjectGraph(root);
        return textResult({ workspaceRoot: root, found: !!graph, graph });
    });
    server.registerTool('inspect_confidence', {
        description: '[PIL · Inspect] Confidence index (CONFIDENCE dimension).',
        inputSchema: workspaceRootSchema.extend({
            entity_id: z.string().optional().describe('Filter by entity id'),
        }),
    }, async ({ workspaceRoot: override, entity_id }) => {
        const root = override ? override : await resolveRoot();
        const index = await readConfidenceIndex(root);
        const entities = index ? queryConfidenceIndex(index, entity_id) : [];
        return textResult({
            workspaceRoot: root,
            found: entities.length > 0,
            schema: index?.schema,
            updated_at: index?.updated_at,
            entities,
        });
    });
    server.registerTool('inspect_health', {
        description: '[PIL · Inspect] Project intelligence health metrics.',
        inputSchema: workspaceRootSchema,
    }, async ({ workspaceRoot: override }) => {
        const root = override ? override : await resolveRoot();
        let health = await readProjectIntelligenceHealth(root);
        if (!health) {
            health = await deriveProjectIntelligenceHealth(root).catch(() => null);
        }
        return textResult({ workspaceRoot: root, found: !!health, health });
    });
    server.registerTool('inspect_why', {
        description: '[PIL · Inspect] Why layer — feature rationale records.',
        inputSchema: workspaceRootSchema,
    }, async ({ workspaceRoot: override }) => {
        const root = override ? override : await resolveRoot();
        const why = await readWhyLayer(root);
        return textResult({ workspaceRoot: root, found: !!why?.features?.length, why });
    });
    const anchorSchema = workspaceRootSchema.extend({
        anchor: z.string().optional().describe('Filter by entity, topic, or module anchor'),
    });
    server.registerTool('inspect_impact', {
        description: '[PIL · Inspect] Impact graph (IMPACT dimension).',
        inputSchema: anchorSchema.extend({
            entity_id: z.string().optional().describe('Alias for anchor — source entity id'),
        }),
    }, async ({ workspaceRoot: override, anchor, entity_id }) => {
        const root = override ? override : await resolveRoot();
        const { graph, entries } = await retrieveImpact(root, entity_id ?? anchor);
        return textResult({
            workspaceRoot: root,
            found: entries.length > 0,
            schema: graph?.schema,
            updated_at: graph?.updated_at,
            entries,
        });
    });
    server.registerTool('inspect_evolution', {
        description: '[PIL · Inspect] Evolution graph — structured transformation chains (EVOLUTION system).',
        inputSchema: anchorSchema,
    }, async ({ workspaceRoot: override, anchor }) => {
        const root = override ? override : await resolveRoot();
        const { graph, chains } = await retrieveEvolution(root, anchor);
        return textResult({
            workspaceRoot: root,
            found: chains.length > 0,
            schema: graph?.schema,
            updated_at: graph?.updated_at,
            chains,
        });
    });
    server.registerTool('inspect_provenance', {
        description: '[PIL · Inspect] Provenance chain — WHY → DECISION → INTENT trace-back (PROVENANCE system).',
        inputSchema: anchorSchema,
    }, async ({ workspaceRoot: override, anchor }) => {
        const root = override ? override : await resolveRoot();
        const { chain, entries } = await retrieveProvenance(root, anchor);
        return textResult({
            workspaceRoot: root,
            found: entries.length > 0,
            schema: chain?.schema,
            updated_at: chain?.updated_at,
            entries,
        });
    });
    // ── Transfer ─────────────────────────────────────────────────────────────
    server.registerTool('transfer_context', {
        description: '[Legacy alias · prefer transfer_project mode=context] Intelligence Transfer Context (~300–800 tokens).',
        inputSchema: transferFormatSchema,
    }, async ({ workspaceRoot: override, format }) => {
        const root = override ? override : await resolveRoot();
        const input = await loadTransferExportInput(root);
        const snapshot = await buildTransferContextSnapshot(input);
        const payload = toTransferContextPayload(snapshot);
        const markdown = formatTransferContextMarkdown(snapshot);
        const tokens = estimateGovernanceTokens(markdown);
        if (format === 'markdown') {
            return { content: [{ type: 'text', text: markdown }] };
        }
        return textResult({
            workspaceRoot: root,
            mode: 'Transfer Context',
            tokens,
            snapshot: payload,
            markdown,
        });
    });
    server.registerTool('transfer_intelligence', {
        description: '[Legacy alias · prefer transfer_project mode=intelligence] Full Intelligence Transfer (~8000 tokens).',
        inputSchema: workspaceRootSchema,
    }, async ({ workspaceRoot: override }) => {
        const root = override ? override : await resolveRoot();
        const input = await loadTransferExportInput(root);
        const markdown = await buildFullIntelligenceMarkdown(input);
        const tokens = estimateGovernanceTokens(markdown);
        return textResult({
            workspaceRoot: root,
            mode: 'Transfer Intelligence',
            tokens,
            markdown,
        });
    });
    const transferHandoffHandler = async ({ workspaceRoot: override }) => {
        const root = override ? override : await resolveRoot();
        const handoff = await getProjectHandoff(root, 'compact');
        const tokens = handoff.text ? estimateGovernanceTokens(handoff.text) : 0;
        return textResult({
            workspaceRoot: root,
            mode: 'Transfer Handoff',
            found: handoff.found,
            tokens,
            text: handoff.text,
        });
    };
    server.registerTool('transfer_handoff', {
        description: '[Legacy alias · prefer transfer_project mode=handoff] Compact handoff (~100–300 tokens) for new-chat continuity.',
        inputSchema: workspaceRootSchema,
    }, transferHandoffHandler);
    server.registerTool('transfer_runtime', {
        description: '[Legacy alias · prefer transfer_handoff] Same as transfer_handoff.',
        inputSchema: workspaceRootSchema,
    }, transferHandoffHandler);
    // ── Capture ──────────────────────────────────────────────────────────────
    server.registerTool('capture_focus', {
        description: '[PIL · Capture · Write] Set current project focus (state.json currentTask). Side effect: persists focus.',
        inputSchema: workspaceRootSchema.extend({
            focus: z.string().min(1).describe('Current project focus (one line)'),
        }),
    }, async ({ workspaceRoot: override, focus }) => {
        const root = override ? override : await resolveRoot();
        const result = await captureProjectFocus(root, focus, 'mcp');
        return textResult(result);
    });
    server.registerTool('capture_note', {
        description: '[PIL · Capture · Write] Append a timestamped note to state.json. Side effect: persists note.',
        inputSchema: workspaceRootSchema.extend({
            text: z.string().min(1).describe('Note text'),
        }),
    }, async ({ workspaceRoot: override, text }) => {
        const root = override ? override : await resolveRoot();
        const result = await captureProjectNote(root, text, 'mcp');
        return textResult(result);
    });
    server.registerTool('capture_decision', {
        description: '[PIL · Capture · Write] Record a decision (append-only log). Side effect: persists decision. Requires selected; optional reason / intent_id / decision_id.',
        inputSchema: workspaceRootSchema.extend({
            selected: z.string().min(1).describe('Selected decision / alternative'),
            reason: z.string().optional().describe('Why this was chosen'),
            intent_id: z.string().optional().describe('Linked intent id'),
            decision_id: z.string().optional().describe('Optional stable decision id'),
        }),
    }, async ({ workspaceRoot: override, selected, reason, intent_id, decision_id }) => {
        const root = override ? override : await resolveRoot();
        const result = await captureProjectDecision(root, { selected, reason, intent_id, decision_id });
        return textResult(result);
    });
    // ── Decision Evolution Pipeline ───────────────────────────────────────────
    server.registerTool('run_decision_evolution', {
        description: '[PIL · Evolution] Detect project-state transitions and enqueue pending decisions for human review. Does NOT auto-commit. Call after significant architectural changes or sync. Ingests git working-tree changes as ChangeEvents first.',
        inputSchema: workspaceRootSchema.extend({
            force: z.boolean().optional().describe('Re-run even if fingerprint unchanged'),
            sessionId: z.string().optional().describe('Optional task/session id for provenance'),
            skip_git_ingest: z.boolean().optional().describe('Skip git→ChangeEvent ingest'),
        }),
    }, async ({ workspaceRoot: override, force, sessionId, skip_git_ingest }) => {
        const root = override ? override : await resolveRoot();
        if (!skip_git_ingest) {
            await publishGitWorkingTreeChanges(root, 'mcp').catch(() => []);
        }
        const result = await runDecisionEvolutionDetect(root, {
            source: 'mcp',
            force: force === true,
            sessionId,
        });
        return textResult(result);
    });
    server.registerTool('note_change_event', {
        description: '[PIL · Evolution] Record a file ChangeEvent into the active Task Session (MCP tool-result bridge). Prefer after write/edit tools; does not Accept Decision.',
        inputSchema: workspaceRootSchema.extend({
            path: z.string().min(1).describe('Workspace-relative file path'),
            action: z.enum(['create', 'modify', 'delete', 'rename']).default('modify'),
        }),
    }, async ({ workspaceRoot: override, path: filePath, action }) => {
        const root = override ? override : await resolveRoot();
        const event = await publishChangeEvent(root, {
            path: filePath,
            action: action ?? 'modify',
            source: 'mcp',
        });
        return textResult({ workspaceRoot: root, event });
    });
    server.registerTool('inspect_pending_decisions', {
        description: '[PIL · Inspect · Prefer] List pending decisions awaiting human review (.contora/lifecycle/pending-decisions/). AI may read; must NOT auto-commit.',
        inputSchema: workspaceRootSchema.extend({
            status: z
                .enum([
                'waiting_review',
                'pending',
                'committed',
                'accepted',
                'ignored',
                'edited',
                'detected',
                'all',
            ])
                .optional()
                .describe('Filter; default waiting_review (alias: pending)'),
        }),
    }, async ({ workspaceRoot: override, status }) => {
        const root = override ? override : await resolveRoot();
        const result = await inspectPendingDecisions(root, status ?? 'waiting_review');
        return textResult(result);
    });
    server.registerTool('review_pending_decisions', {
        description: '[Legacy alias · prefer inspect_pending_decisions] Same as inspect_pending_decisions(status=waiting_review).',
        inputSchema: workspaceRootSchema,
    }, async ({ workspaceRoot: override }) => {
        const root = override ? override : await resolveRoot();
        return textResult(await inspectPendingDecisions(root, 'waiting_review'));
    });
    server.registerTool('review_decisions', {
        description: '[PIL · Lifecycle · Prefer] Review pending decision queue or one pending_id. AI may read; must NOT auto-accept. Prefer before commit_decision.',
        inputSchema: workspaceRootSchema.extend({
            pending_id: z.string().optional().describe('Optional pending id; omit to get top of queue'),
        }),
    }, async ({ workspaceRoot: override, pending_id }) => {
        const root = override ? override : await resolveRoot();
        return textResult(await reviewDecision(root, pending_id));
    });
    server.registerTool('commit_decision', {
        description: '[PIL · Capture · Write] Accept Decision — promotes a pending decision into ADR (.contora/decisions/). Reasoning State accept (not Git commit). REQUIRES user_confirmed=true after explicit human confirmation. Agents must NOT auto-accept.',
        inputSchema: workspaceRootSchema.extend({
            pending_id: z.string().min(1).describe('Pending decision id from inspect_pending_decisions'),
            user_confirmed: z
                .boolean()
                .describe('Must be true — user explicitly confirmed Accept Decision in this turn'),
            decision: z.string().optional().describe('Override decision title'),
            why: z.string().optional().describe('Override why / reason'),
            alternatives: z.array(z.string()).optional(),
            tradeoffs: z.array(z.string()).optional(),
            impact: z.array(z.string()).optional(),
        }),
    }, async ({ workspaceRoot: override, pending_id, user_confirmed, decision, why, alternatives, tradeoffs, impact, }) => {
        if (user_confirmed !== true) {
            return textResult({
                ok: false,
                error: 'commit_decision refused: user_confirmed must be true. Inspect/review only until the human explicitly Accepts.',
            });
        }
        const root = override ? override : await resolveRoot();
        const result = await commitPendingDecision(root, {
            pending_id,
            decision,
            why,
            alternatives,
            tradeoffs,
            impact,
            source: 'mcp',
        });
        return textResult(result);
    });
    server.registerTool('ignore_pending_decision', {
        description: '[PIL · Write] Mark a pending decision as ignored after human decline. Requires pending_id.',
        inputSchema: workspaceRootSchema.extend({
            pending_id: z.string().min(1).describe('Pending decision id'),
        }),
    }, async ({ workspaceRoot: override, pending_id }) => {
        const root = override ? override : await resolveRoot();
        const result = await ignorePendingDecision(root, pending_id);
        return textResult({
            workspaceRoot: root,
            ignored: !!result,
            pending: result,
        });
    });
    server.registerTool('get_decision_evolution', {
        description: '[PIL · Evolution · Prefer] Decision Evolution Graph + waiting pending + project-state fingerprint. How the project evolved decision-by-decision.',
        inputSchema: workspaceRootSchema,
    }, async ({ workspaceRoot: override }) => {
        const root = override ? override : await resolveRoot();
        return textResult(await getDecisionEvolution(root));
    });
    // ── Retrieval Intelligence ────────────────────────────────────────────────
    server.registerTool('get_project_context', {
        description: '[PIL · Retrieval] Project background context for questions and exploration (decisions, constraints, evolution, state). For pre-edit agent work use prepare_execution_context instead. Read-only — does not Accept Decision.',
        inputSchema: workspaceRootSchema.extend({
            task: z.string().optional().describe('What the agent is about to do'),
            files: z.array(z.string()).optional().describe('Files in focus'),
            intent: z
                .enum(['modify', 'debug', 'explain', 'design', 'review', 'unknown'])
                .optional()
                .describe('Task intent; default modify'),
            mode: z
                .enum(['context', 'handoff', 'intelligence', 'history', 'execution'])
                .optional()
                .describe('Retrieval mode; default context (background query). Use prepare_execution_context before edits.'),
            budget: z.number().int().positive().optional().describe('Soft token budget (default 4000)'),
        }),
    }, async ({ workspaceRoot: override, task, files, intent, mode, budget }) => {
        const root = override ? override : await resolveRoot();
        const resolvedMode = mode ?? 'context';
        const pkg = await retrieveContext(root, {
            source: 'mcp',
            mode: resolvedMode,
            intent: intent ?? 'explain',
            taskContext: { text: task, files },
            budget,
        });
        return textResult({
            workspaceRoot: root,
            id: pkg.id,
            mode: resolvedMode,
            markdown: pkg.markdown,
            domains: pkg.project_context.domains,
            plan: pkg.plan,
            item_count: pkg.items.length,
            items: pkg.items.map((i) => ({
                id: i.id,
                type: i.type,
                title: i.title,
                domain: i.domain,
                score: i.score,
                stale: i.stale,
            })),
            budget: pkg.budget,
            explain: pkg.explain,
        });
    });
    server.registerTool('prepare_execution_context', {
        description: '[PIL · Retrieval · Prefer] Prepare minimal must-know context before the agent executes a task (Analyzer → Risk → Retrieval → Budget). Call immediately before architecture-sensitive edits. Read-only — does not Accept Decision.',
        inputSchema: workspaceRootSchema.extend({
            task: z.string().min(1).describe('What the agent is about to do'),
            files: z.array(z.string()).optional().describe('Files in focus'),
            intent: z
                .enum(['modify', 'debug', 'explain', 'design', 'review', 'unknown'])
                .optional()
                .describe('Task intent; default modify'),
            budget: z.number().int().positive().optional().describe('Soft token budget (default 4000)'),
        }),
    }, async ({ workspaceRoot: override, task, files, intent, budget }) => {
        const root = override ? override : await resolveRoot();
        const pkg = await retrieveContext(root, {
            source: 'mcp',
            mode: 'execution',
            intent: intent ?? 'modify',
            taskContext: { text: task, files },
            budget,
        });
        return textResult({
            status: 'Execution Context Ready',
            workspaceRoot: root,
            task,
            ready: pkg.trigger?.need_retrieval !== false,
            trigger: pkg.trigger,
            domains: pkg.project_context.domains,
            risk_signals: pkg.project_context.signals.filter((s) => /risk|constraint|stale|critical/i.test(s)),
            markdown: pkg.markdown,
            plan: pkg.plan,
            item_count: pkg.items.length,
            items: pkg.items.map((i) => ({
                id: i.id,
                type: i.type,
                title: i.title,
                domain: i.domain,
                score: i.score,
                stale: i.stale,
                provenance: i.provenance,
            })),
            budget: pkg.budget,
            explain: pkg.explain,
        });
    });
    server.registerTool('explain_context', {
        description: '[PIL · Retrieval] Explain why specific context items were included for a task. Read-only.',
        inputSchema: workspaceRootSchema.extend({
            task: z.string().optional().describe('Task / question text'),
            files: z.array(z.string()).optional(),
            intent: z
                .enum(['modify', 'debug', 'explain', 'design', 'review', 'unknown'])
                .optional(),
        }),
    }, async ({ workspaceRoot: override, task, files, intent }) => {
        const root = override ? override : await resolveRoot();
        return textResult(await explainRetrieval(root, {
            source: 'mcp',
            intent: intent ?? 'explain',
            taskContext: { text: task, files },
        }));
    });
}
