# Retrieval Intelligence

Developer reference for Contorium’s **read-only** context delivery layer.

> Retrieval delivers the **minimum correct project context** before AI work.  
> It does **not** judge facts, Accept decisions, or mutate Decision Evolution.

```text
Change → Decision Evolution → Indexes → Retrieval → Context Package → AI Work → New Change
```

---

## Pipeline

```text
Request
  → Context Analyzer
  → Retrieval Trigger
  → Mode Plan / Router
  → Multi-source Retrieve
  → Rank (incl. dependency affinity)
  → Budget
  → Context Package (+ provenance + fingerprint)
```

Sources: **Decision · Evolution · Constraint · State · Activity**

---

## Trigger layer

Full retrieval is not always required. `evaluateRetrievalTrigger` forces retrieval for:

- Modes: `execution` · `handoff` · `intelligence` · `history`
- High-risk domains / elevated project risk
- Action intents (`modify`, …) with active files

Low-signal explain/read-only tasks without files may skip retrieval.

Key files: `trigger/retrievalTrigger.ts` · `trigger/riskDetector.ts`

---

## Provenance

Each retrieved item carries provenance so answers can explain *why Contorium surfaced this*.

Package metadata includes trigger reasons, plan sources, budget, and fingerprint.

---

## Ranking

Score combines semantic relevance with **dependency / impact affinity** (module graph match matters more than keywords alone for code work).

Constraints use priority (`critical` first) via severity/type/scope.

---

## Activity vs history

| Source | Meaning |
|--------|---------|
| Activity | Recent task/session change activity |
| Decision / Evolution / Constraint / State | Durable project intelligence |

Do not treat Task Session noise as long-term “history knowledge.”

---

## Cache fingerprint

Cache keys use async **context fingerprint** (not TTL alone) so similar tasks can reuse packages safely.

---

## Modes & budgets

| Mode | Typical use | Soft budget (default) |
|------|-------------|------------------------|
| `context` | Background / IDE strip | ~4000 |
| `execution` | Agent about to edit | ~3500 |
| `handoff` | Continuity transfer | mode plan |
| `intelligence` | Broader intelligence export | mode plan |
| `history` | Timeline-oriented | mode plan |

---

## Surfaces

| Surface | Entry |
|---------|-------|
| CLI | `contorium context build\|inspect\|explain\|search\|reindex` · `contorium inspect` · `contorium explain <topic>` |
| MCP | `prepare_execution_context` · `get_project_context` · `explain_context` |
| IDE | Project Context Ready · Refresh · Copy for AI |
| Control Surface | `prepareContext` |

Index rebuild is **CLI-only** (`contorium context reindex`). MCP does not expose index maintenance.

---

## Persistence

Under `.contora/` (retrieval indexes, packages/logs, constraints) — shared by IDE, MCP, and CLI via `@contora/state-core`.

---

## Related docs

- [DECISION_EVOLUTION.md](./DECISION_EVOLUTION.md) — produces the intelligence Retrieval delivers
- [MCP.md](./MCP.md) · [CLI.md](./CLI.md) · [IDE_EXTENSION.md](./IDE_EXTENSION.md) — user-facing surfaces
