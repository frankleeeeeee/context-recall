# Decision Candidate Generator + Severity Scoring

Developer reference for Contorium V1 scoring — **rule-first**, no LLM for fact judgment.

> **Candidate** answers: *Could this change represent a project decision?*  
> **Severity** answers: *How important is it, and what notification level is needed?*

---

## Pipeline

```text
Change Events → Task Session → Change Understanding
      → Decision Candidate Generator → Severity Scoring Engine
      → Review Queue / Popup (IDE)
```

---

## Checklist

| Item | Status | Notes |
|------|--------|-------|
| Module split: Candidate ≠ Severity | Done | `candidate/` · `severity/` |
| Change Event input | Done | Task Session + `.contora/cognitive-events/file-changes/` |
| State Transition input | Done | `decision-events/transitions/` + legacy mirror |
| Impact Graph input | Done | `.contora/graph/impact_graph.json` |
| State Transition (+80 raw) | Done | `STATE_TRANSITION_POINTS` |
| Architecture Pattern (db/auth/deploy + extensions) | Done | `architecturePattern.ts` |
| Core dependency added (+20) | Done | `package_deps` diff · `detectAddedCoreDeps` |
| Impact `log(n)*10` capped at 30 | Done | `impactRadius.ts` |
| Historical Conflict (+50) | Done | `historicalConflict.ts` |
| Candidate thresholds ignore/observe/candidate | Done | After 0–100 normalize: `<40` / `40–80` / `80+` |
| Severity five dimensions + routing | Done | `severityEngine.ts` · IDE modal/badge |
| Candidate JSON (with severity preview) | Done | `observed-candidates/` includes `severity_preview` |
| Review Queue | Done | `ReviewManager` · `pending-decisions/` |
| L3 Understanding (decision-detector) | Done | `decisionDetector.ts` |
| L3 Lifecycle | Done | Candidate → Pending → Accept |
| L3 Governance strong alerts | Done | Severity routing; governance risk stays separate |
| L7 IDE Review UI | Done | `decisionReviewPanel.ts` |
| V1: no AI fact judgment | Done | `--ai` only polishes wording |
| V2/V3: small model / history learning | Planned | Design path, not implemented |

---

## Implementation notes (vs early draft)

| Draft idea | Implementation | Why |
|------------|----------------|-----|
| CandidateScore as raw sum (80+40+20…) | **Normalized weighted 0–100** | Prevents score explosion; thresholds stay `<40/80` |
| Database domain weight 30 | Aligned | `DOMAIN_WEIGHT.database = 30` |
| FrequencyPenalty | Engineering enhancement | Same-domain repeats within 30 days reduce noise |

---

## CandidateScore (normalized)

```text
total =
  StateTransition * 0.4
+ Pattern         * 0.2
+ Impact          * 0.2
+ Dependency      * 0.1
+ Conflict        * 0.1
```

---

## Severity

```text
Severity = Domain + BlastRadius + Irreversibility + Intent + Historical + FrequencyPenalty
```

| Level | Score | IDE behavior |
|-------|-------|--------------|
| LOW | 0–30 | Hidden |
| NORMAL | 30–60 | Sidebar queue |
| HIGH | 60–85 | Sidebar + badge |
| CRITICAL | 85+ | Modal (Review Now / Later) |

Blast radius uses **Impact Graph module count** (path-segment estimate when no graph).

---

## Audit fixes applied

| Issue | Fix |
|-------|-----|
| `previousDeps` misused signals | Use `project-state.package_deps` diff |
| Dependency layer false +20 on existing database signal | Only new core deps or weak manifest signals |
| `detectPendingDecisions()` empty-array stub | Throws; callers must use async API |
| `normalizePending` hardcoded severity | Falls back to Severity Engine |
| Severity ignored Impact Graph | `resolveImpactModuleCount` |
| ChangeEvent not mirrored to cognitive-events | `changeEventBus` mirror write |

---

## Related docs

- [DECISION_EVOLUTION.md](./DECISION_EVOLUTION.md)
- [RETRIEVAL.md](./RETRIEVAL.md)
