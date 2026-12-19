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
   | **6. Journeys improved** | `03-product/user-journeys/`, `02-processes/<scope>/`, `03-product/design/` (approved UX baselines only) | PBB `flows/FLxx.md` & persisted `Prototype` locator |
   | **7. Cost & schedule constraints** | `00-project-status/risks.md` / `dependencies.md` (durable cross-change constraints only) | `change` `## CURRENT STATE` (explicitly state `not estimated in upstream` when ungrounded—never fabricate) |

2. Request traceability verification from pbb-design for selected PBIs. Request authority, attachment, structural and graph coverage audits from business-memory. Keep M08 pending on failure.
3. Present the synthesis, approval status and outstanding Business/UX/Technical questions. In read-only review report findings by severity. Otherwise request M08 after review and confirm the returned coverage result before advancing.
