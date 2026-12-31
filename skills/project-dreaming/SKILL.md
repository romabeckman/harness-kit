---
name: project-dreaming
description: Review development episodes to propose test-selection hypotheses for the next RED, or triage existing records at release review. Accept an operator request or a scoped post-task review from TDD or the autonomous orchestrator.
---

# Project Dreaming

## Entrypoint Router

| Trigger | Scope | Entry |
|---|---|---|
| Operator request, interactive TDD (after Step 4), or autonomous Memory (accepted features) | One project + one feature; first-pass and no-finding episodes are eligible | Steps 1 → 2 → 3 |
| Standalone release/between-delivery triage | Active queue, unresolved handoffs, published counterevidence/changed sources | Step 4 directly (no episode receipt) |

Accept a feature node/path, episode or session ID, trace, test locator, rework entry, or hypothesis ID. Read only `Hypothesis record`, `States and reconciliation`, and `Analysis receipt` in [CONTRACTS.md](references/CONTRACTS.md).

## Invariants

- **REQUIRED:** Resolve the explicitly supplied project directory before reading/writing. Work one project and feature at a time; ambiguous ownership → return `incomplete`.
- **REQUIRED:** Use project-relative paths (or workspace-relative across projects, `.` for root, or project tag) in all records, evidence, commands, errors, receipts, and summaries. **PROHIBITED:** Persist or report machine-specific absolute paths.
- **PROHIBITED:** Use or cite `docs/product/` (including `docs/product/project-dreaming/`) as evidence. Temp episode files only locate underlying sources outside `docs/product/` (unavailable → `incomplete`).
- **PROHIBITED:** Launch evaluation or decide outcomes during Dreaming (including collection-only diagnosis). Evaluation belongs exclusively to [Dream Evaluator](../dream-evaluator/SKILL.md).

## 1. Select evidence

1. **Parallel route & orient:** Read `docs/.graph.json`, the feature micrograph, and `docs/harness-history/learning/active/` (fallback: exact paths/targeted search) to verify behavior owner, current requirements, and relevant tests. Read `docs/business/intent.md` + governing business doc when business rules apply. Limit inspection to task sources + targeted deduplication/counterevidence checks; do not scan full history after each task.
2. **Inspect episode chronologically:** Scope to the same project/feature and keep each signal's originating attempt. Accept written tests, tests discarded for equivalent coverage, rework, and reviewer suggestions (classified findings optional). For traces: metadata + outcome → cited steps → underlying evidence. Session summaries are leads until checked; never attribute another attempt from a reused session.
3. **Verify direct TDD / test claims:** Accept session ID + event locator, or test path + locator (+ optional revision/run ID). Test title/code proves what it checks; claiming regression detection requires the run result (otherwise mark outcome unknown). Missing historical session, task, attempt, or run IDs never force `incomplete` when the owning test path and exact locator are inspectable (see [Analysis receipt](references/CONTRACTS.md#analysis-receipt)).
4. **Route non-hypothesis outcomes:**
   - Factual correction only → include claim, owner, support in caller handoff (or pass directly to `project-memory` on standalone review); use `docs/adr/TESTS.md` only for adopted project-wide conventions.
   - Skill/harness-level change → route with representative episodes to `meta-harness`.
   - No testable decision → return `no_hypothesis` (reason + inspected sources). Unreadable required source/ownership → return `incomplete` (missing input).

## 2. Formulate or reconcile a hypothesis

1. **Deduplicate & check memory:** Inspect `active/`, `archived/`, `proposals/`, `qa-scenarios/`, published `## RED guidance`, and canonical Project Memory (`docs/adr/**`, `docs/.digest.md`, feature `graph.knowledge`). Match decision/condition/exception to reuse ID; append new origins by locator (same origin = no-op); follow aliases.
2. **Classify `kind` & `tags` (keeping required `schema_version: 1` fields):**

| `kind` | When to use | Target & special rule |
|---|---|---|
| `red-guidance` | Test-selection, ordering, or boundary heuristic (`phase: before-red`) | `docs/feature/*.md` `## RED guidance` |
| `memory-rule` | Architectural invariant, testing standard, or bug-derived rule | `docs/adr/*.md`, `.digest.md`, or `graph.knowledge`. If already in canonical memory + verified code/tests, record `codified_in` and refer for `codified` instead of leaving an unlinked `candidate` |
| `feature-evolution` | Missing capability, security safeguard, or cross-cutting enhancement (e.g., brute-force lockout tagged `[security, authentication]`) | `docs/harness-history/learning/proposals/<id>.md`; state concrete risk, affected features, and validation criteria |
| `qa-scenario` | Runtime, E2E, browser, CLI, Docker, or installed-package check | `qa-orchestrator` / E2E suites (`docs/harness-history/learning/qa-scenarios/<id>.md`) |

3. **Admission & phrasing:** One verifiable episode + falsifiable decision suffice (impact, recurrence, rework, prior guidance, and future ticket are not required; prioritize evaluation by impact/recurrence/error cost/proximity). Reject generic advice ("write more tests"), green test counts without a concrete choice, and pure duplicates; record 0..N hypotheses (no quota). Reconcile due triggers/counterevidence on existing IDs regardless of novelty.
4. **Keep minimal & falsifiable:** State condition, action, exception, prediction, refutation, and `review_trigger` (a future condition suffices; Dream Evaluator chooses the verification task). Separate observed facts, unknowns, and predictions. Material revision keeps prior frozen text and requires re-evaluation before publishing.

## 3. Record and report

1. Persist record + verifiable origin under `CONTRACTS.md`; record counterevidence on the same ID. Confirm record/feature revisions before edits and resolve interrupted transitions by ID.
2. Revisit touched records and due triggers in the feature (and current backlog on feature/release review); merge duplicates or remove unsupported abandoned drafts per [States and reconciliation](references/CONTRACTS.md#states-and-reconciliation) (never delete a verifiable origin for age/missing ticket; preserve evaluator-owned results/receipts).
3. Verify all claimed files in the owning project before returning the [analysis receipt](references/CONTRACTS.md#analysis-receipt) (post-task review may return no handoff). Report owning project, ID, revision, pending candidates, and next trigger.

## 4. Triage pending work (release or scoped review)

1. **Scope:** Review `active/` records, unresolved publish/withdraw handoffs, and published records with counterevidence or changed contracts/sources (including features without recent deliveries). Missing task/source leaves item pending with concrete next condition.
2. **Memory Reconciliation, Reaper & Purge Pass:**
   - Cross-check each `active/` candidate against `docs/adr/**`, `docs/.digest.md`, and `docs/feature/**` (`graph.knowledge`, `## RED guidance`). If already codified and supported by code/tests, record `codified_in` in `## Triage` and refer ID to Dream Evaluator to archive as `codified`. Classify untyped legacy candidates (`kind` + `tags`) for task-independent evaluation.
   - Reap `docs/harness-history/learning/proposals/*.md` (`status: proposed`) and `qa-scenarios/*.md` (`status: ready`): mark `implemented`/`superseded` (or prune if terminal) any proposal already absorbed into `docs/feature/**` or `docs/pbb/**`, and mark `qa-scenarios` `superseded` if covered by `tests/e2e/` or withdrawn.
   - **Purge `archived/` after review:** Verify graduated `archived/<id>.md` records have their live target (`## RED guidance`, `codified_in`, `proposals/<id>.md`, or `qa-scenarios/<id>.md`) and no pending withdrawal/handoff, then **delete `archived/<id>.md`**. Also delete `obsolete`/`duplicate` (zero inbound refs) and `refuted` records once release review confirms them.
3. **Record & refer:** Append a dated `## Triage` entry (trigger/source, disposition, next action/trigger). Keep valid guidance; refer met triggers, interrupted handoffs by original locator, and credible counterevidence (for withdrawal or newly evaluated replacement) to Dream Evaluator (same project + ID in a separate session). Report items referred vs. waiting.
