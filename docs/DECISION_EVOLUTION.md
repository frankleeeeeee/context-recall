# Decision Evolution Pipeline

Developer reference for Contorium’s **Detect → Review → Accept Decision → Evolution** flow.

> Contorium **Accept Decision** records **reasoning state**. It is not a Git commit.

---

## Checklist

| Item | Status | Location |
|------|--------|----------|
| ChangeEvent v1 + ChangeEventBus | Done | `changeEvent.ts` · `changeEventBus.ts` |
| IDE / MCP / CLI producers | Done | watch · `note_change_event` · `publishGitWorkingTreeChanges` |
| TaskSessionManager | Done | Shared task session id |
| TaskBoundary (idle + stable git + !ai) | Done | `taskBoundary.ts` |
| State Transition + decision-events | Done | `transitions/` + legacy mirror |
| Evidence Builder | Done | `decision-events/evidence/` |
| Candidate score normalized 0–100 | Done | `normalizeCandidateScore` |
| Severity + FrequencyPenalty | Done | Domain weights aligned to V2 |
| ReviewManager state machine | Done | detected → pending → accepted \| ignored |
| Evolution Graph `from`/`to` + `from_decision_id` | Done | Written on Accept |
| Conflicting transition → Lifecycle stale | Done | `lifecycleStaleBridge.ts` |
| L4 API aliases | Done | `detectTransition` · `createDecisionReview` · `acceptDecision`… |
| L6 Control Surface | Done | detect → createReview → commit/ignore → evolve |
| IDE Review Panel | Done | Evidence · Accept/Edit/Ignore · Review Now/Later |
| MCP never auto-Accept | Done | Requires `user_confirmed=true` |
| CLI accept / history | Done | `decisions accept` · `decisions history` |

Scoring details: [DECISION_CANDIDATE_SEVERITY.md](./DECISION_CANDIDATE_SEVERITY.md)

---

## Commands

```bash
contorium decisions detect [--force] [--ai]
contorium decisions pending
contorium decisions review [id]
contorium decisions accept|commit 1
contorium decisions ignore 1
contorium decisions history|evolution
contorium decisions stale
contorium decisions merge <old-adr> <new-adr>
```
