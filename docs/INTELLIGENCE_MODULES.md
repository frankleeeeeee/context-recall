# Decision Evolution & Retrieval Intelligence

User-facing overview of Contorium’s two complementary intelligence modules.

> **Decision Evolution** turns meaningful project change into durable decisions.  
> **Retrieval Intelligence** delivers the minimum correct context before AI work.

Together they close the loop:

```text
Change → Detect → Review → Accept Decision → Indexes
                                              ↓
                         Retrieval → Context Package → AI Work → New Change
```

---

## Decision Evolution

Detect architectural **state transitions**, queue them for **human review**, then **Accept Decision** into ADR history and an evolution graph.

> Accept Decision records **reasoning state**. It is not a Git commit.

```text
Change → Detect → Review → Accept Decision → Evolution
```

| Stage | Meaning |
|-------|---------|
| Detect | Compare project-state fingerprints / change events |
| Review | Pending decisions (human only) |
| Accept | Write ADR + evolution edge |
| Evolution | Query how the project’s decisions progressed |

**Severity routing (IDE):** LOW hidden · NORMAL sidebar · HIGH sidebar + badge · CRITICAL modal

Agents may **read** pending decisions. They must **not** auto-accept without explicit user confirmation.

### Surfaces

| Surface | Entry |
|---------|-------|
| IDE | **Decision Review** — Detect · Review · Accept / Edit / Ignore |
| CLI | `contorium decisions detect\|pending\|review\|accept\|ignore\|evolution` |
| MCP | `run_decision_evolution` · `inspect_pending_decisions` · `commit_decision` · `ignore_pending_decision` · `get_decision_evolution` |

Further detail: [DECISION_EVOLUTION.md](./DECISION_EVOLUTION.md) · [DECISION_CANDIDATE_SEVERITY.md](./DECISION_CANDIDATE_SEVERITY.md)

---

## Retrieval Intelligence

Build the **minimum correct project context** before AI edits — from decisions, constraints, evolution, state, and recent activity.

> Retrieval is **read-only**. It does not invent decisions or Accept them.

```text
Intent → Analyze → Trigger → Retrieve → Rank → Budget → Context Package
```

| Mode | Typical use |
|------|-------------|
| `context` | Background / exploratory context |
| `execution` | Agent about to modify architecture-sensitive code |

Index rebuild is a **system** operation: CLI `contorium context reindex` only — not exposed on MCP.

### Surfaces

| Surface | Entry |
|---------|-------|
| IDE | **Project Context Ready** · Refresh · **Copy for AI** |
| CLI | `contorium context build\|inspect\|explain\|search\|reindex` · `contorium inspect` · `contorium explain <topic>` |
| MCP | `prepare_execution_context` (before edits) · `get_project_context` · `explain_context` |

Further detail: [RETRIEVAL.md](./RETRIEVAL.md)

---

## Suggested workflow

```text
1. Work in IDE / agent session
2. Before architecture-sensitive edits → prepare context (IDE Copy for AI / MCP prepare_execution_context / CLI context build)
3. After meaningful changes → Decision Evolution detect
4. Human reviews pending items → Accept or Ignore
5. Accept refreshes retrieval indexes for the next session
```

---

## Related docs

- [OVERVIEW.md](./OVERVIEW.md) — product architecture  
- [SURFACES.md](./SURFACES.md) — IDE / CLI / MCP roles  
- [MCP.md](./MCP.md) · [CLI.md](./CLI.md) · [IDE_EXTENSION.md](./IDE_EXTENSION.md)
