# Transversal Phase Closeout & Reconciliation

Apply this checklist at the end of **`01 Analysis`**, **`02 Execution`** and **`03 Testing`** so a different person or session can resume cleanly without losing decisions or memory alignment. Keep Git commit/push out of this flow (handled by the operator separately).

## Closeout checklist (every phase boundary)

1. **Reconcile phase outputs:** Confirm the phase's required artifacts, observed evidence, open gaps and any explicitly accepted risks (`Proceeded with accepted risk` — never disguised as `PASS`).
2. **Persist the phase record:** Save/update the owning row and next action in `docs/product/downstream/<slice-id>.md` (or return unsaved in handback when read-only).
3. **Sync Business Memory (when linked and authorized):**
   - Request `business-memory` `sync` (`phase-summary`) to update the short row in `## DOWNSTREAM PHASE SUMMARY` (`00`–`04`) with the qualified technical reference and next action so the next session finds the exact state.
   - Request targeted `business-memory consolidate` **only under separate explicit authority** (e.g., `04-architecture/` after `01 Analysis` or a material slice; `03-product/testing/<scope>.md` after `03 Testing`). Record `pending` with the reason when authorization is missing or the change is archived.
4. **Update Project Memory (when applicable and authorized):** Route new or changed single-project ADRs/facts through `project-memory` without duplicating executor updates.
5. **Confirm transition (`STOP`):** Summarize what was saved, what remains `pending`, and any accepted risks — then ask explicitly whether to **start the next phase now** or **stop here for another person/session to resume**. WAIT for the answer.

| Closing phase | Phase-specific consolidation prompt | Next phase |
| --- | --- | --- |
| **`01 Analysis`** | `ARCHITECTURE.md: approved`; ask about `business-memory consolidate` into `04-architecture/` (approved/planned). | `02 Execution` *(pre-dev `scope-refinement` if `Refined`, then TDD / `developer-devops`)* |
| **`02 Execution`** | Code Review (`PASS` or accepted risk recorded in `DECISIONS.md`); note strategic changes for `04-architecture/` if any. | `03 Testing` *(Stage A: `TEST-PLAN.md`)* |
| **`03 Testing`** | `TEST-PLAN.md: completed` (keep `## Run history`); ask about `business-memory consolidate` of validated `PASS` scenarios into `03-product/testing/<scope>.md`. | `04 Reconciliation` *(global delivery closeout)* |

For the final end-to-end closeout after `03 Testing`, apply [04 Reconciliation](execution.md#reconciliation).
