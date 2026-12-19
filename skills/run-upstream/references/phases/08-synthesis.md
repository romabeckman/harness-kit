# Phase 08 — Synthesis and Review

Synthesize the Lean Inception MVP Canvas dimensions across existing canonical `business-memory` owners and the `change` record—**never** creating a standalone `MVP-CANVAS.md`—and execute a full traceability and authority audit (`08 — Synthesis` and `review` mode).

## Inputs

- Active `change` record (`## UPSTREAM CHECKPOINT`, `## OBJECTIVE`, `## CURRENT STATE`, `## TRACEABILITY`, `## EVIDENCE`, `## HISTORY`), consolidated `01`–`05` records, `00-project-status/{overview,roadmap,risks,dependencies}.md`, and associated `03-product/design/backlogs/<pbb-id>/` package / prototype descriptors.

## Facilitation steps

1. **Map the 7 Lean Inception MVP Canvas dimensions to canonical owners.**
   - Assemble and verify coherence across all 7 dimensions without creating `MVP-CANVAS.md` or duplicating canonical claims:

   | Lean Inception MVP dimension | Durable canonical owner (`business-memory`) | Initiative-specific detail (`change` / PBB) |
   | --- | --- | --- |
   | **1. Segmented personas** | [Persona owner](../../../business-memory/references/DISCOVERY.md) and linked product briefs | PBB `## 4. Personas` (`PE01…`) & `change` scope summary |
   | **2. MVP proposal** | `01-business/strategy/vision.md` (`Is / Is Not / Does / Does Not`) | `change` `## OBJECTIVE` |
   | **3. Expected result / hypothesis** | `00-project-status/roadmap.md` (`Wave 1 — MVP` objective & hypothesis) | `change` `## OBJECTIVE` & `## CURRENT STATE` |
   | **4. Metrics to validate hypothesis** | [Metric owner](../../../business-memory/references/DISCOVERY.md) (`hypothesis` claims until baseline/target confirmed) | `change` `## CURRENT STATE` / PBB `## 3. Expectations` |
   | **5. Features & selected PBIs** | `01-business/capabilities/<cap>.md` (`[Pending delivery: change:<id>]` slices) & `01-business/rules/` | `UPSTREAM CHECKPOINT` `Selected PBIs` vs. `Deferred PBIs` & PBB `PBI01…` |
   | **6. Journeys improved** | `03-product/user-journeys/`, `02-processes/<scope>/`, `03-product/design/` (approved UX baselines only) | PBB `flows/FLxx.md` & `ui-prototype/` (`Prototype` locator) |
   | **7. Cost & schedule constraints** | `00-project-status/risks.md` / `dependencies.md` (durable cross-change constraints only) | `change` `## CURRENT STATE` (explicitly state `not estimated in upstream` when ungrounded—never fabricate) |

2. **Run progressive consolidation, authority, and traceability audit (`review` & `08 — Synthesis`).**
   - **Forward & reverse traceability:** every selected PBI traces to `FNxx`, `PExx`, `PRxx`/`EXxx`, and at least one non-status canonical `change` edge; every material stakeholder decision/constraint maps to a canonical owner, PBB record, or explicit deferred/excluded note.
   - **Authority & ontology hygiene:**
     - Approved domain rules/capabilities use top-first atomic `R1…` clauses, marking undelivered changes `[Pending delivery: change:<id>]` above operational baseline notes.
     - Every `supported` `requirement` claim cites `request`, `specification`, or `decision` evidence; unapproved proposals, prototype behaviors, and unverified metric targets remain `hypothesis` claims (`status: "unresolved"` with concrete `gap`, never `[Effective]`).
   - **Phase & artifact honesty:** omitted phases remain `pending` or justified `skipped` (never `completed`); waived prototypes remain `skipped` / `M07 (waived)`; `memory_graph.py --check` passes with zero errors or prohibited files (`MVP-CANVAS.md`, `UPSTREAM.md`, `UPSTREAM-STATE.json`, `docs/upstream/`).
3. **Review synthesis with participant and checkpoint (`M08`).**
   - Present the concise 7-dimension MVP synthesis, authority breakdown (approved vs. hypothesis), and remaining Business/UX/Technical gaps. In read-only `review` mode, report audit findings ordered by severity without modifying files.
   - When updates are authorized, reconcile baseline ([../concurrency.md](../concurrency.md)), consolidate newly approved durable adjustments, set `Synthesis: completed` and `Latest milestone: M08`, increment `Checkpoint revision`, and validate via `memory_graph.py --write --expect ...` and `--check`.
   - After index publication and before accepting M08, run `memory_graph.py <business-root> --coverage`. In read-only review, audit the persisted indexes as they stand. On failure, record findings and keep synthesis incomplete. If a completion checkpoint was already written, correct it through the guarded write procedure before advancing.
