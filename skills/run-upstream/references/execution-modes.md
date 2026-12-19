# Execution Modes

Execution modes express operator intent, not rigid CLI subcommands. Infer the initial mode from the request during [00-bootstrap.md](phases/00-bootstrap.md), confirm whenever ambiguous, and allow the participant to combine phases or switch modes mid-session without losing persisted progress.

## Mode catalog

| Mode | Intent | Default phase route | Typical milestones |
| --- | --- | --- | --- |
| `full` | Run end-to-end upstream from discovery to authorized handoff with review pauses. | `00` → `01` → `02` → `03` → `04` → `05` → `06` → `07` (assess/execute or waive) → `08` → `09` | `M00`–`M09` |
| `discovery` | Investigate and record problem context, evidence, constraints, and hypotheses. | `00` → `01` | `M00`, `M01` |
| `vision` | Define or revise product/change vision and `Is / Is Not / Does / Does Not` guardrails. | `00` → `02` | `M00`, `M02` |
| `design` | Elaborate or update personas, journeys, functionalities, PBIs, rules, and traceability. | `00` → `03` → `04` | `M00`, `M03`, `M04` |
| `assessment` | Evaluate relative value, effort, Business/UX/Technical uncertainties, risks, and dependencies. | `00` → `05` | `M00`, `M05` |
| `sequencing` | Prioritize backlog slices, define MVP and delivery waves, and split selected/deferred PBIs. | `00` → `06` | `M00`, `M06` |
| `prototype` | Execute standalone or package-linked UI prototyping using retrieved domain/PBB context. | `00` → `07` | `M00`, `M07` |
| `evaluate` | Post-delivery [outcome review](discovery.md#evaluate). Persist as Mode `review` under the existing checkpoint contract. | 00 then targeted 08 | No new milestone |
| `review` | Audit current initiative results, decisions, traceability, gaps, baseline drift, and conflicts. | `00` → targeted review of `08` / affected phases (read-only unless updates authorized) | `M00`, `M08` (when updated) |
| `resume` | Resume an existing `change:<id>` from its persisted `UPSTREAM CHECKPOINT` and `NEXT ACTION`. | `00` → reconciliation → persisted `Current phase` / `NEXT ACTION` | `M00` → active phase milestone |
| `handoff` | Reconcile baseline, validate gates, and prepare authorized scope for downstream consumption. | `00` → `09` | `M00`, `M09` |

## Selective execution and sufficiency rules

1. **No forced linear prerequisites.** Earlier phases are not mandatory when grounded inputs from `business-memory`, an existing `03-product/design/backlogs/<pbb-id>/` package, or user-supplied evidence already satisfy the target phase's entry needs:
   - `vision` requires identifiable problem or strategic intent (`01-business/strategy/` or change `## OBJECTIVE`).
   - `design` requires problem/goal framing; if personas are absent, run `03 — Personas` before `04 — Design`.
   - `assessment` and `sequencing` require identifiable functionalities or PBIs (`PBB.md` or capability slices).
   - `prototype` requires a review goal and UI/journey scope (from `business-memory`, an existing PBB, or supplied feature/mockup input)—never force full discovery or full PBB generation first.
   - `handoff` requires selected scope, reconciled baseline, and target-specific gate evidence ([handoff-contract.md](handoff-contract.md)).
2. **Honest phase accounting.** Never mark an omitted phase `completed`. Leave unvisited phases `pending`; mark a deliberately bypassed phase `skipped` only with explicit rationale in the phase table `Notes`, `Prototype: waived (...)`, or `## HISTORY`; mark intentionally postponed phases `deferred`.
3. **Partial completion ≠ upstream completion.** Completing a targeted mode (for example `discovery`, `design`, or `prototype`) updates its corresponding phase status and milestone, sets a concrete `## NEXT ACTION`, and pauses cleanly without promoting `change.state` to `ready_for_refinement` or `ready_for_implementation` unless the relevant lifecycle and handoff gates are met.
4. **Mid-session transitions.** When a participant shifts intent mid-run (for example, moving from `prototype` feedback back into `design`, or pausing `full` after `M01`), update `Mode` and `Current phase` in `## UPSTREAM CHECKPOINT`, record the transition in `## HISTORY`, and load the newly selected phase reference.
