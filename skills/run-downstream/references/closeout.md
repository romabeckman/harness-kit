# Transversal Phase Closeout & Reconciliation

Apply this checklist at the end of **`01 Analysis`**, **`02 Execution`** and **`03 Testing`** so a different person or session can resume cleanly without losing decisions or memory alignment. Keep Git commit/push out of this flow (handled by the operator separately).

## Closeout checklist (every phase boundary)

1. **Reconcile phase outputs:** Confirm the phase's required artifacts, observed evidence, open gaps and any explicitly accepted risks (`Proceeded with accepted risk` — never disguised as `PASS`).
2. **Persist the phase record:** Save/update the owning row and next action in `docs/product/downstream/<slice-id>.md` (or return unsaved in handback when read-only).
3. **Sync Business Memory (automatic when linked):**
   - Apply [linked memory sync](phase-records.md#linked-memory-sync) via `business-memory` automatically: for `change:<id>`, run `sync` (`phase-summary`) to update `## DOWNSTREAM PHASE SUMMARY` (`00`–`04`) immediately at every phase boundary (`01`, `02`, `03`, `04`) — **NEVER** defer `phase-summary` sync to a later phase in a writable session — and at `03 Testing` closeout auto-promote validated `PASS` scenarios into `03-product/testing/<scope>.md`; for process-scoped runs without `change:<id>`, auto-sync `02-processes/<scope>/<process>.md`, `03-product/testing/<scope>.md` and `00-project-status/projects/<project-key>.md` at `03 Testing` / `04 Reconciliation`.
   - For structural `business-memory consolidate` (`04-architecture/`, durable `01`–`05` updates, or `archive`), ask explicitly (active gate) and run **only under separate explicit authority**. Record `pending` with the exact reason only when read-only, declined, archived or blocked.
4. **Verify and update Project Memory (REQUIRED for `02 Execution` `app` slices):** Confirm `tdd-orchestrator` Step 5 executed `project-memory` (including creating missing baseline docs and indexes for new/undocumented projects) and reflects any post-review fixes; if Step 5 was skipped or incomplete, run `project-memory` now (or record `pending` with the exact blocker — **NEVER** omit silently). For other phases, route new or changed single-project ADRs/facts through `project-memory` when authorized without duplicating executor updates.
5. **Confirm transition (`STOP`):** Summarize what was saved (including `project-memory` and Business Memory sync receipts), what remains `pending`, and any accepted risks — then ask explicitly whether to **start the next phase now** or **stop here for another person/session to resume**. WAIT for the answer.

| Closing phase | Phase-specific closeout gate | Next phase |
| --- | --- | --- |
| **`01 Analysis`** | `ARCHITECTURE.md: approved`; automatic `phase-summary` sync; ask about `business-memory consolidate` into `04-architecture/` (approved/planned). | `02 Execution` *(pre-dev `scope-refinement` if `Refined`, then TDD / `developer-devops`)* |
| **`02 Execution`** | `tdd-orchestrator` Steps 5–6 receipts (`project-dreaming` + `project-memory` updated/reconciled after any review fixes + `dream-evaluator`); Review & QA re-verified `PASS` (or recorded accepted risk in `DECISIONS.md`); automatic `phase-summary` sync; note strategic changes for `04-architecture/` if any. | `03 Testing` *(Stage A: `TEST-PLAN.md`)* |
| **`03 Testing`** | `TEST-PLAN.md: completed` (keep `## Run history`); auto-sync `phase-summary` and auto-promote validated `PASS` scenarios into `03-product/testing/<scope>.md` via `business-memory`. | `04 Reconciliation` *(automatic `delivery checkpoint` sync & closeout)* |

For the final end-to-end closeout after `03 Testing`, apply [04 Reconciliation](execution.md#reconciliation).
