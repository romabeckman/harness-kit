# Transversal Phase Closeout & Reconciliation

Apply this checklist at the end of **`01 Analysis`**, **`02 Design`**, **`03 Execution`** and **`04 Testing`** so a different person or session can resume cleanly without losing decisions or memory alignment. Keep Git commit/push out of this flow (handled by the operator separately).

## Closeout checklist (every phase boundary)

1. **Reconcile phase outputs:** Confirm the phase's required artifacts, observed evidence, open gaps and any explicitly accepted risks (`Proceeded with accepted risk` — never disguised as `PASS`).
2. **Persist the phase record:** Save/update the owning row and next action in `docs/product/downstream/<slice-id>.md` (or return unsaved in handback when read-only).
3. **Sync Business Memory (automatic when linked):**
   - Apply [linked memory sync](phase-records.md#linked-memory-sync) via `business-memory` automatically: for `change:<id>`, run `sync` (`phase-summary`) to update `## DOWNSTREAM PHASE SUMMARY` (`00`–`05`) immediately at every phase boundary (`01`, `02`, `03`, `04`, `05`) — **NEVER** defer `phase-summary` sync to a later phase in a writable session — and at `04 Testing` closeout auto-promote validated `PASS` scenarios into `03-product/testing/<scope>.md`; for process-scoped runs without `change:<id>`, auto-sync `02-processes/<scope>/<process>.md`, `03-product/testing/<scope>.md` and `00-project-status/projects/<project-key>.md` at `04 Testing` / `05 Reconciliation`.
   - For structural `business-memory consolidate` (`04-architecture/`, durable `01`–`05` updates, or `archive`), ask explicitly (active gate) and run **only under separate explicit authority**. Record `pending` with the exact reason only when read-only, declined, archived or blocked.
4. **Verify and update Project Memory:**
   - **`02 Design` (Full Code Design):** Confirm `project-memory` persisted approved `planned` `docs/adr/ARCHITECTURE.md` and `docs/adr/TESTS.md` (or record `pending` with reason if read-only/unauthorized).
   - **`03 Execution` (`app` slices — REQUIRED):** Confirm `tdd-orchestrator` Step 5 executed `project-memory` (reconciling `planned → observed` and creating/updating feature routes and indexes) and reflects any post-review fixes; if Step 5 was skipped or incomplete, run `project-memory` now (or record `pending` with the exact blocker — **NEVER** omit silently). For other phases, route new or changed single-project ADRs/facts through `project-memory` when authorized without duplicating executor updates.
5. **Confirm transition (`STOP`):** Summarize what was saved (including `project-memory` and Business Memory sync receipts), what remains `pending`, and any accepted risks — then ask explicitly whether to **start the next phase now** or **stop here for another person/session to resume**. WAIT for the answer. *(For brownfield + `Direct` fast-pass in `02 Design`, combine inheritance confirmation and transition to `03 Execution` in one concise prompt.)*

| Closing phase | Phase-specific closeout gate | Next phase |
| --- | --- | --- |
| **`01 Analysis`** | `ARCHITECTURE.md: approved`; slice split (`app` vs. `infra/platform`) and deferred scope boundaries recorded; automatic `phase-summary` sync; ask about `business-memory consolidate` into `04-architecture/` (approved/planned). | `02 Design` *(internal code architecture & best practices, path selection `Refined` vs. `Direct`, and `scope-refinement` if `Refined`)* |
| **`02 Design`** | Internal code architecture resolved (`Inherited` fast-pass or `planned` `docs/adr/ARCHITECTURE.md` & `TESTS.md` persisted via `project-memory`); delivery path selected (`Refined`, `Direct`, or `infra/platform`); `003`/`004`/UX verified if `Refined` (skipped if `Direct` or `infra/platform`); automatic `phase-summary` sync. | `03 Execution` *(TDD / `developer-devops` + Code Review & QA)* |
| **`03 Execution`** | `tdd-orchestrator` Steps 5–6 receipts (`project-dreaming` + `project-memory` reconciled `planned → observed` after any review fixes + `dream-evaluator`); Review & QA re-verified `PASS` (or recorded accepted risk in `DECISIONS.md`); automatic `phase-summary` sync; note strategic changes for `04-architecture/` if any. | `04 Testing` *(Stage A: `TEST-PLAN.md`)* |
| **`04 Testing`** | `TEST-PLAN.md: completed` (keep `## Run history`); auto-sync `phase-summary` and auto-promote validated `PASS` scenarios into `03-product/testing/<scope>.md` via `business-memory`. | `05 Reconciliation` *(automatic `delivery checkpoint` sync & closeout)* |

For the final end-to-end closeout after `04 Testing`, apply [05 Reconciliation](execution.md#reconciliation).
