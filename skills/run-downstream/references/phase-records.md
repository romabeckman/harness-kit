# Downstream phase records

## Record a phase

Before advancing, pausing or ending a phase, and after each execution slice returns, save or update the verified result and next action. Reuse the current authorized task or run record if it can be reopened across sessions. Otherwise, with write authority, use `docs/product/downstream/<slice-id>.md` under the validated technical state root. Allocate one stable filesystem-safe slice ID per verified scope and reuse it from the record on resume. Never write into the Business Memory tree from a technical workflow.

Record the slice ID, change ID and reviewed revision or independent scope reference, and verified project roots once. Keep the latest outcome for each phase (updating superseded statuses such as `paused → completed` when closing a phase so local and Business Memory phase records stay aligned) and retain material supersessions or evidence already referenced. Reopen the record after saving. Use this Markdown shape:

```markdown
# Downstream: <slice-id>
- Scope: <change ID and reviewed revision, selected PBIs or independent scope>
- Architecture attachment: <00-project-status/architecture/<change-id>/ARCHITECTURE.md (status) via business-memory | local (below) | none (Quick Check clear)>
- Test plan attachment: <00-project-status/testing/<change-id>/TEST-PLAN.md (status) via business-memory | local (<slice-id>-tests.md) | not_started>
- Projects: <resolved project identities and paths>

| Phase | Status | Outcome and evidence | Next action |
| --- | --- | --- | --- |
| 00 Preparation | <status> | <handoff, workspace, suggested/active Git branch per repo and authority checks; gaps> | <action> |
| 01 Analysis | <status> | <Technical Discovery (`Quick Check` or `Full Macro`), Exit Gate status, `ARCHITECTURE.md` link, macro/stack decisions, explicitly deferred scope boundaries, slice split (`app` vs. `infra/platform`) and NFRs; gaps> | <action> |
| 02 Design | <status> | <internal code architecture (`Inherited` fast-pass or approved style, folder layout, layer rules & coding best practices), `project-memory` `planned` `docs/adr/ARCHITECTURE.md` & `TESTS.md` plus conditional `DATABASE.md` / `API-DESIGN.md` receipt/pending, recommended/selected delivery path (`Refined` vs. `Direct`), pre-dev `scope-refinement` (`003`/`004`/UX if `Refined`, or skipped for `Direct`/`infra/platform`), `phase-summary` sync receipt; gaps> | <action> |
| 03 Execution | <status> | <returned TDD (`Steps 1–6`, `project-dreaming` + `project-memory` `planned → observed` reconciliation + `dream-evaluator` receipts) or `developer-devops` slices, changed artifacts, test/smoke evidence, Review & QA verdict (including re-verification after fixes), `phase-summary` sync receipt, blockers> | <action> |
| 04 Testing | <status> | <`TEST-PLAN.md` locator/status, Stage A approval, Stage B sub-agent surfaces executed (API/UI/CLI/smoke), pass/fail/blocked counts, evidence, bugs/re-tests, unverified limitations, accepted risks> | <action> |
| 05 Reconciliation | <status> | <acceptance result, memory, sync and deployment disposition> | <action> |
```

When a `change:<id>` exists and `Full Macro Discovery` runs, store the macro summary and `## Technical Interview` exclusively in `00-project-status/architecture/<change-id>/ARCHITECTURE.md` through `business-memory` (see [architecture attachment lifecycle](../../business-memory/references/DOWNSTREAM-SYNC.md#architecture-attachment-lifecycle)) and reference it above — never duplicate it locally. When no `change:<id>` exists (independent scope), record the macro summary and `## Technical Interview` directly in this local file (or in handback if read-only).

Use `completed`, `in_progress`, `paused`, `skipped` or `blocked` (use `skipped` for phases explicitly excluded/waived by the operator, with reason in `Outcome`). Omit unstarted phases. Reuse executor and Project Memory records as evidence. Keep project-specific architectural decisions in Project Memory, tactical design and scenarios in their specifications, and implementation evidence with the executor. A phase record describes what occurred and links to those sources.

If writing is unavailable or the request is read-only, return the same record in the handback and state that it was not saved. Preserve all unsaved fields and the next action. Never claim a resumable saved record where none exists.

## Linked memory sync

In a writable session connected to Business Memory (unless read-only or explicitly declined by the operator), running `run-downstream` **automatically authorizes** executing operational persistence via the `business-memory` local skill and its CLI/protocol (never edit Business Memory ad hoc outside `business-memory` rules):

- **Change-linked mode (verified active `change:<id>`):**
  - **Working attachments (staging):** `00-project-status/architecture/<change-id>/ARCHITECTURE.md` and `00-project-status/testing/<change-id>/TEST-PLAN.md` (with index `--check`).
  - **Phase summaries (`sync` `phase-summary`):** update `## DOWNSTREAM PHASE SUMMARY` (`00`–`05`) on the owning `change:<id>` at every phase boundary (`01`–`05`) right after updating `docs/product/downstream/<slice-id>.md` (never write a split slice's phase summary onto a separate umbrella/parent change).
  - **Architecture promotion (`consolidate` into `04-architecture/`):** automatically promote approved strategic architecture (`system-landscape/`, `domain-model/`, `contracts/{apis,events,data}/`, `decisions/`, `bounded-contexts/`) from `00-project-status/architecture/<change-id>/ARCHITECTURE.md` into `04-architecture/` marked `[Planned: change:<id>]` upon operator approval of `01 Analysis` (`ARCHITECTURE.md: approved`), and reconcile `[Planned: change:<id>]` → `[Observed]` (folding in `02 Design`/`03 Execution` contract/schema refinements) while marking the staging attachment `Status: consolidated` with links to canonical owners at `05 Reconciliation`.
  - **Delivery checkpoint (`sync`):** reconcile `## DELIVERY PROGRESS`, `change.projects` (adding every registered `project:<id>` cited in `DELIVERY PROGRESS` to the `memory` JSON block), `## EVIDENCE`, lifecycle `state` and `memory_graph.py --write` / `--check` automatically after recording `docs/product/DECISIONS.md` and `docs/product/downstream/<slice-id>.md` in `05 Reconciliation` (or when closing tests/cycle), keeping `01-business/` clauses at `[Pending delivery: change:<id>]` until delivery is confirmed so active changes do not drift.
  - **Validated test promotion (`consolidate`):** once the operator approves `04 Testing`, automatically promote durable validated `PASS` scenarios into `03-product/testing/<scope>.md` via `business-memory`.
- **Process-scoped mode (no `change:<id>`, operator chose to continue in `run-downstream` with Business Memory):**
  - Keep working phase and test artifacts local (`docs/product/downstream/<slice-id>.md`, `<slice-id>-tests.md`, `docs/product/DECISIONS.md`).
  - On closing `04 Testing` / `05 Reconciliation`, automatically delegate to `business-memory` to: (1) create or update the delivered business process/flow record in `02-processes/<scope>/<process>.md` (`type: "process"`, `scopes: ["<scope>"]`, `## PURPOSE` / `## KNOWLEDGE` / `## EVIDENCE` citing the operator request and verified delivery — never execution logs or unapproved formal business rules), generating `02-processes/<scope>/.graph.json`; (2) promote operator-approved validated `PASS` scenarios into `03-product/testing/<scope>.md`; (3) update `00-project-status/projects/<project-key>.md` (`scopes` including `<scope>`, `## CURRENT STATE`, `## EVIDENCE`); and (4) run `memory_graph.py --write` / `--check`.

Pass this authority to `business-memory` without asking again. **Separate explicit operator authority** is still required for business-domain structural `consolidate` (`01`–`03` rules/capabilities/UX, `05-knowledge/`, updating `Consolidation: consolidated` or `waived`), `archive` (Archival Gate via `--coverage --change`), `sanitize` (for non-blocking `external_findings` or domain pending items), deployment, and any Git write (`init`/`add`/`commit`/`push` — always out of scope and never bundled with memory sync).

**NEVER** leave Business Memory sync `pending` by omission at `04 Testing` or `05 Reconciliation` closeout. Record `pending` ONLY if the session is read-only, the operator explicitly declined sync, the change is archived, or `business-memory` returned a conflict/blocker — stating the exact reason and recovery action.

For a verified active linked change, run [Business Memory phase-summary sync](../../business-memory/references/DOWNSTREAM-SYNC.md#downstream-phase-summary) at each phase boundary automatically under this policy. Pass a short outcome and technical reference, without copying the technical record. If read-only, declined, archived or blocked, retain the summary in the handback or technical record and report synchronization `pending` with the exact reason. Never use a phase summary as approval or as evidence of a delivered slice.

## Strategic architecture

At Analysis, after each execution slice and during Reconciliation, check new or revised decisions against [area 04 ownership](../../business-memory/references/DOCUMENT-CONTRACT.md#layout-and-ownership). Revisit pending items on resume. Skip consolidation for project-only changes or unchanged evidence already consolidated.

For a verified Business Memory destination in a writable linked session (`change:<id>`), promote approved strategic architecture into `04-architecture/` (`system-landscape/`, `domain-model/` for shared entities/attributes/PII/owners, `contracts/{apis,events,data}/` for shared exchange contracts, `decisions/`, `bounded-contexts/`) automatically under [linked memory sync](#linked-memory-sync) via `business-memory consolidate` (marked `[Planned: change:<id>]` upon `01 Analysis` approval and reconciled to `[Observed]` + `ARCHITECTURE.md` `Status: consolidated` at `05 Reconciliation`). For non-linked or standalone sessions, require explicit authority covering the affected records. Pass the strategic impact, affected systems and consumers, scope or change ID, and project-qualified ADR or contract references. Distinguish proposed, approved, planned and observed behavior. Reconcile implementation differences against the same canonical record.

Record the returned disposition and verified record reference in the phase outcome. Link it from any authorized change summary. If the destination, authority, evidence or verification is missing, or consolidation conflicts, report `pending` with the reason and next action in the phase record or handback. Preserve independent work.

## Analysis handback

1. Close `01 Analysis` once the [Technical Discovery Exit Gate](architecture.md#technical-discovery-exit-gate) passes (`ARCHITECTURE.md: approved` when linked, or local summary when independent). Record applicable macro/stack decisions, boundary contracts, explicitly deferred scope boundaries, NFRs, slice split (`app` vs. `infra/platform`) and unanswered questions. Keep delivery path selection (`Refined` vs. `Direct`) for [02 Design](design.md#024-select-delivery-path-refined-vs-direct) once internal code architecture and test baseline are settled.
2. Apply [Transversal Phase Closeout](closeout.md) for **`01 Analysis`** (save phase record, run automatic [linked memory sync](#linked-memory-sync) for `phase-summary` and `04-architecture/` `[Planned: change:<id>]` promotion when `ARCHITECTURE.md` is approved, and ask whether to start [02 Design](design.md) now or pause — unless the request ended at analysis only or lacks implementation/design authority).

## Resume

Resolve the saved technical record from the operator's reference or the verified change record (`## DOWNSTREAM PHASE SUMMARY`, including under `00-project-status/changes/archived/<id>.md` when auditing an archived change; preserve legacy `00`–`04` rows as read-only history on existing records). If the retrieval packet omits the phase summary, read that section only from the resolved change file. For linked `Full Macro Discovery`, also read the owning `00-project-status/architecture/<change-id>/ARCHITECTURE.md` attachment (including its `## Technical Interview` rows and status). For `02 Design`, reuse verified `docs/adr/ARCHITECTURE.md` / `docs/adr/TESTS.md` (planned or observed) and matching `003`/`004` specs when present. For linked `04 Testing`, also read `00-project-status/testing/<change-id>/TEST-PLAN.md` (and pick up at Stage A approval or Stage B `PENDING`/`FAIL`/`BLOCKED` rows). Revalidate the change, accepted scope, reviewed revision, project paths, current evidence, selected path and authority before resuming. Compare the reviewed scope and artifact revisions. A change file revision that differs only because a phase summary was saved does not invalidate the recorded scope. If an input changed materially, return affected work to the earliest affected phase. Preserve independent valid work. If prior path authorization cannot be verified, obtain a new choice before dispatch. A change summary is a locator and progress report, not an authorization or replacement for the technical record.
