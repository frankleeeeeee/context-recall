import type { AdapterKind } from '../types.js';
import { syncWorkspaceState } from '../adapterSync.js';
import { adapterPreWriteHook, recordGuardSession } from '../governance/adapterHook.js';
import { guardActionLabel, preActionCheck } from '../governance/executionGuard.js';
import { ensureGovernanceLayer } from '../governance/init.js';
import {
  analyzeProject,
  getProjectState,
  refreshProjectCognitive,
  updateCognitiveFromInput,
} from '../governance/internalApi.js';
import { getGovernanceSummary } from '../governance/governanceEngine.js';
import { validateAndTrackChange } from '../governance/changeTracker.js';
import type {
  ControlAnalyzeResult,
  ControlCheckResult,
  ControlDecisionEvolutionResult,
  ControlExecuteInput,
  ControlExecuteResult,
  ControlGovernanceResult,
  ControlIntentResult,
  ControlRetrievalResult,
  ControlSurfaceContext,
} from './types.js';
import type { PreActionCheckInput } from '../governance/types.js';

/**
 * Contorium Control Surface — unified closed-loop entry for IDE / MCP / CLI.
 * Adapters call this layer; state-core remains the single truth engine.
 */
export class ContoriumControlSurface {
  readonly workspaceRoot: string;
  readonly source: AdapterKind;

  constructor(workspaceRoot: string, source: AdapterKind) {
    this.workspaceRoot = workspaceRoot;
    this.source = source;
  }

  private ctx(): ControlSurfaceContext {
    return { workspaceRoot: this.workspaceRoot, source: this.source };
  }

  /** Ensure governance seed + lightweight sync (idempotent). */
  async ensureReady(): Promise<{ governance_initialized: boolean; synced: boolean }> {
    const gov = await ensureGovernanceLayer(this.workspaceRoot);
    const sync = await syncWorkspaceState(this.workspaceRoot, this.source, { skipGitScan: true }).catch(
      () => ({ updated: false }),
    );
    return {
      governance_initialized: gov.initialized,
      synced: sync.updated === true,
    };
  }

  async getGovernance(): Promise<ControlGovernanceResult> {
    await ensureGovernanceLayer(this.workspaceRoot);
    const governance = await getGovernanceSummary(this.workspaceRoot);
    return { ...this.ctx(), loop: 'governance', governance };
  }

  async checkAction(input: PreActionCheckInput): Promise<ControlCheckResult> {
    await ensureGovernanceLayer(this.workspaceRoot);
    const guard = await preActionCheck(this.workspaceRoot, input);
    await recordGuardSession(this.workspaceRoot, guard, {
      source: `${this.source}:control`,
      target_path: input.target_path,
    });
    return {
      ...this.ctx(),
      loop: 'check',
      guard,
      label: guardActionLabel(guard.action),
    };
  }

  async updateIntent(userInput: string): Promise<ControlIntentResult> {
    await ensureGovernanceLayer(this.workspaceRoot);
    const update = await updateCognitiveFromInput(this.workspaceRoot, userInput);
    await refreshProjectCognitive(this.workspaceRoot).catch(() => undefined);
    return { ...this.ctx(), loop: 'intent', update };
  }

  async analyze(): Promise<ControlAnalyzeResult> {
    const snapshot = await analyzeProject(this.workspaceRoot);
    return { ...this.ctx(), loop: 'analyze', snapshot };
  }

  async getState(): Promise<Awaited<ReturnType<typeof getProjectState>>> {
    return getProjectState(this.workspaceRoot);
  }

  /**
   * Full closed loop: governance check → optional audit → cognitive feedback sync.
   * Intent → State → Governance → Execution feedback
   */
  async executeAction(input: ControlExecuteInput): Promise<ControlExecuteResult> {
    await ensureGovernanceLayer(this.workspaceRoot);

    const hook = await adapterPreWriteHook(
      this.workspaceRoot,
      input,
      { strict: input.strict === true, source: `${this.source}:execute` },
    );
    const guard = hook.guard;

    let tracked = false;
    let change_id: string | undefined;
    if (input.audit !== false) {
      const track = await validateAndTrackChange(this.workspaceRoot, input, `${this.source}:control-execute`);
      tracked = track.recorded;
      change_id = track.change_id;
    }

    await refreshProjectCognitive(this.workspaceRoot).catch(() => undefined);

    return {
      ...this.ctx(),
      loop: 'execute',
      allowed: hook.allowed,
      guard,
      label: guardActionLabel(guard.action),
      tracked,
      change_id,
      feedback: {
        cognitive_synced: true,
        governance_ready: true,
      },
    };
  }

  /** Detect project-state transitions and enqueue pending decisions. */
  async detectTransition(opts?: {
    sessionId?: string;
    force?: boolean;
  }): Promise<ControlDecisionEvolutionResult> {
    const {
      runDecisionEvolutionDetect,
      publishGitWorkingTreeChanges,
    } = await import('../intelligence/decision-evolution/index.js');
    if (this.source === 'cli' || this.source === 'mcp') {
      await publishGitWorkingTreeChanges(this.workspaceRoot, this.source).catch(() => undefined);
    }
    const result = await runDecisionEvolutionDetect(this.workspaceRoot, {
      source: this.source,
      sessionId: opts?.sessionId,
      force: opts?.force,
    });
    return { ...this.ctx(), loop: 'detect_transition', result };
  }

  /**
   * Create / refresh Decision Review queue (Candidate → Pending).
   * Runs detect when empty so createReview is not list-only.
   */
  async createReview(): Promise<ControlDecisionEvolutionResult> {
    const {
      createDecisionReview,
      inspectPendingDecisions,
      runDecisionEvolutionDetect,
    } = await import('../intelligence/decision-evolution/index.js');
    let listed = await inspectPendingDecisions(this.workspaceRoot, 'waiting_review');
    if (!listed.count) {
      await runDecisionEvolutionDetect(this.workspaceRoot, {
        source: this.source,
        force: false,
      });
      listed = await inspectPendingDecisions(this.workspaceRoot, 'waiting_review');
    }
    const result = await createDecisionReview(this.workspaceRoot);
    return {
      ...this.ctx(),
      loop: 'create_review',
      result: { ...result, count: listed.count, pending: listed.pending },
    };
  }

  /** Human-confirmed Accept Decision into ADR history. */
  async commitDecision(input: {
    pending_id: string;
    decision?: string;
    why?: string;
    alternatives?: string[];
    tradeoffs?: string[];
    impact?: string[];
  }): Promise<ControlDecisionEvolutionResult> {
    const { acceptDecision } = await import('../intelligence/decision-evolution/index.js');
    const result = await acceptDecision(this.workspaceRoot, {
      ...input,
      source: this.source,
    });
    await refreshProjectCognitive(this.workspaceRoot).catch(() => undefined);
    return { ...this.ctx(), loop: 'commit_decision', result };
  }

  /** Decline a pending decision (human). */
  async ignoreDecision(pendingId: string): Promise<ControlDecisionEvolutionResult> {
    const { ignoreDecision } = await import('../intelligence/decision-evolution/index.js');
    const result = await ignoreDecision(this.workspaceRoot, pendingId);
    return { ...this.ctx(), loop: 'create_review', result: { ignored: !!result, pending: result } };
  }

  /** Read Decision Evolution Graph + waiting pending overlay. */
  async evolveDecision(): Promise<ControlDecisionEvolutionResult> {
    const { getDecisionEvolution } = await import('../intelligence/decision-evolution/index.js');
    const result = await getDecisionEvolution(this.workspaceRoot);
    return { ...this.ctx(), loop: 'evolve_decision', result };
  }

  /**
   * Retrieval Intelligence — prepare minimal correct context for current AI task.
   * Does not modify decisions; read-only packaging.
   */
  async prepareContext(input?: {
    text?: string;
    files?: string[];
    intent?: string;
    mode?: string;
    budget?: number;
  }): Promise<ControlRetrievalResult> {
    const { retrieveContext } = await import('../intelligence/retrieval/index.js');
    const result = await retrieveContext(this.workspaceRoot, {
      source: this.source,
      mode: (input?.mode as
        | 'context'
        | 'handoff'
        | 'intelligence'
        | 'history'
        | 'execution'
        | undefined) ?? 'execution',
      intent: (input?.intent as
        | 'modify'
        | 'debug'
        | 'explain'
        | 'design'
        | 'review'
        | 'unknown'
        | undefined) ?? 'modify',
      taskContext: {
        text: input?.text,
        files: input?.files,
      },
      budget: input?.budget,
    });
    return { ...this.ctx(), loop: 'prepare_context', result };
  }
}

export function createControlSurface(workspaceRoot: string, source: AdapterKind): ContoriumControlSurface {
  return new ContoriumControlSurface(workspaceRoot, source);
}
