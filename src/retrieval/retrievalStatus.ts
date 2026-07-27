/**
 * IDE Retrieval Status — compact "Project Context Ready" model (优化.md).
 */
export interface RetrievalStatusCounts {
  decisions: number;
  constraints: number;
  evolution: number;
  state: number;
  activity: number;
  total: number;
}

export interface SidebarRetrievalStatus {
  ready: boolean;
  line: string;
  domains: string[];
  risk: string;
  mode: string;
  counts: RetrievalStatusCounts;
  packageId?: string;
  budgetUsed?: number;
  budgetLimit?: number;
}

export const EMPTY_RETRIEVAL_STATUS: SidebarRetrievalStatus = {
  ready: false,
  line: 'Build context for the active file',
  domains: [],
  risk: 'low',
  mode: 'context',
  counts: { decisions: 0, constraints: 0, evolution: 0, state: 0, activity: 0, total: 0 },
};

export function summarizeContextPackage(pkg: {
  id: string;
  project_context: { domains: string[]; risk: string };
  items: Array<{ type: string }>;
  budget: { used_estimate: number; limit: number };
  source?: string;
}): SidebarRetrievalStatus {
  const counts: RetrievalStatusCounts = {
    decisions: pkg.items.filter((i) => i.type === 'decision').length,
    constraints: pkg.items.filter((i) => i.type === 'constraint').length,
    evolution: pkg.items.filter((i) => i.type === 'evolution').length,
    state: pkg.items.filter((i) => i.type === 'state').length,
    activity: pkg.items.filter((i) => i.type === 'activity' || i.type === 'history').length,
    total: pkg.items.length,
  };
  const parts: string[] = [];
  if (counts.decisions) {
    parts.push(`${counts.decisions} Decision${counts.decisions === 1 ? '' : 's'}`);
  }
  if (counts.constraints) {
    parts.push(`${counts.constraints} Constraint${counts.constraints === 1 ? '' : 's'}`);
  }
  if (counts.evolution) {
    parts.push(`${counts.evolution} Evolution`);
  }
  if (counts.state) {
    parts.push(`${counts.state} State`);
  }
  return {
    ready: counts.total > 0,
    line: parts.length ? parts.join(' · ') : 'No matching project intelligence yet',
    domains: pkg.project_context.domains,
    risk: pkg.project_context.risk,
    mode: 'context',
    counts,
    packageId: pkg.id,
    budgetUsed: pkg.budget.used_estimate,
    budgetLimit: pkg.budget.limit,
  };
}
