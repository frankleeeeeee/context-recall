# Contorium Documentation

User guides for Contorium — the **Project Intelligence Layer (PIL)** with a **Cognitive Interaction Layer (CIL)** on top.

> Contorium records and preserves project intelligence. It does not decide for the project.

**Current release: v1.3.1** — adds **Decision Evolution** (Detect → Review → Accept) and **Retrieval Intelligence** (minimum correct context before AI work). See [OVERVIEW.md](./OVERVIEW.md).

---

## Start here

| Document | Content |
|----------|---------|
| [OVERVIEW.md](./OVERVIEW.md) | Product overview — features, architecture, three runtimes |
| [INSTALL.md](./INSTALL.md) | Install IDE, MCP, and CLI; usage and uninstall |
| [SURFACES.md](./SURFACES.md) | IDE / CLI / MCP roles and Transfer boundaries |
| [PIL_RUNTIME.md](./PIL_RUNTIME.md) | PIL operations — Capture · Inspect · Transfer |

---

## How to use each surface

| Document | Surface |
|----------|---------|
| [IDE_EXTENSION.md](./IDE_EXTENSION.md) | VS Code / Cursor extension |
| [MCP.md](./MCP.md) | `@contorium/mcp` stdio server |
| [CLI.md](./CLI.md) | `contorium` terminal CLI |
| [DASHBOARD.md](./DASHBOARD.md) | Cognitive State terminal UI |
| [packages/mcp/README.md](../packages/mcp/README.md) | MCP package quick start (npm) |

---

## Intelligence & cognition

| Document | Topic |
|----------|-------|
| [CIL.md](./CIL.md) | Cognitive Interaction Layer — ask, health, DNA |
| [LIFECYCLE.md](./LIFECYCLE.md) | Knowledge Lifecycle — decision trust & review queue |
| [AI_LAYER.md](./AI_LAYER.md) | Optional LLM explanation layer (default off) |

---

## Developer notes

Internal design / implementation references (not required for end users):

| Document | Topic |
|----------|-------|
| [DECISION_EVOLUTION.md](./DECISION_EVOLUTION.md) | Decision Evolution Pipeline — Detect → Review → Accept |
| [DECISION_CANDIDATE_SEVERITY.md](./DECISION_CANDIDATE_SEVERITY.md) | Candidate generator + severity scoring |
| [RETRIEVAL.md](./RETRIEVAL.md) | Retrieval Intelligence — minimum correct context before AI work |

Verify MCP tools locally:

```bash
npm run test:mcp-tools:prefer
npm run test:mcp-tools
```

---

## Capability groups (aligned across surfaces)

```text
Capture → Structure → Preserve → Retrieve → Transfer
```

| Group | MCP (preferred) | CLI | IDE |
|-------|-----------------|-----|-----|
| **Inspect** | `inspect_*` · `ask_project` · `inspect_pending_decisions` | `contorium inspect …` · `ask` · `decisions pending` | Sidebar panels |
| **Transfer** | `transfer_project` | `contorium transfer …` | Transfer Context / Intelligence |
| **Capture** | `capture_focus` · `capture_note` · `capture_decision` · `commit_decision` | `contorium capture …` · `decisions commit` | Focus · note · decision |
| **Lifecycle** | `get_knowledge_health` · `get_review_queue` | `lifecycle` · `review` | Explore · Review Queue |
| **Evolution** | `run_decision_evolution` · `get_decision_evolution` | `decisions detect` · `decisions evolution` | Decision Review |
| **Retrieval** | `prepare_execution_context` · `get_project_context` · `explain_context` | `context build` · `context explain` · `inspect` | Project Context Ready |

Legacy aliases (`get_project_*`, split `transfer_*`) remain for compatibility — see [MCP.md](./MCP.md).

---

## Three peer runtimes

```text
IDE ──┐
MCP ──┼──► @contora/state-core (PIL Core) ──► .contora/
CLI ──┘
```

All runtimes share one local repository (`.contora/`). No cloud dependency.

---

## External links

- [README](../README.md) — project overview  
- Website: https://www.contorium.dev/  
- npm MCP: https://www.npmjs.com/package/@contorium/mcp  
