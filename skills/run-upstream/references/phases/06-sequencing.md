# Phase 06 — Sequencing (MVP and Waves)

Prioritize functionalities and PBIs, define the Minimum Viable Product (`Wave 1 — MVP`) and incremental follow-on waves using Lean Inception sequencing rules, and synchronize PBB ranks, `UPSTREAM CHECKPOINT` selections, and `00-project-status/roadmap.md`.

## Inputs and selective entry (`sequencing` mode)

- Candidate `PBIxx` / `FNxx` items (`03-product/design/backlogs/<pbb-id>/PBB.md`) or living `capability:*` slices, paired with assessment ratings (`M05` or inline relative value/effort/confidence/dependency inputs; unvisited earlier phases remain `pending`).
- Domain `00-project-status/roadmap.md` Wave Sequencer and `concurrent_changes`.

## Facilitation steps

1. **Apply Lean Inception wave sequencing rules.**
   - Partition slices into `Wave 1 — MVP`, `Wave 2`, `Wave 3…`, and `Deferred` while enforcing four invariants:
     1. **Dependency order:** no slice may appear in an earlier wave than an unresolved functional or cross-change prerequisite.
     2. **Smallest testable MVP:** `Wave 1 — MVP` must form a coherent, end-to-end usable/verifiable increment that tests the core business hypothesis for at least one persona journey—never a technical-layer-only wave.
     3. **Effort & uncertainty balance:** avoid concentrating multiple `EEE` or `Low (Red)` confidence items in a single wave when splittable or deferrable; front-load high-value (`$$$`) or high-learning items once core prerequisites are met.
     4. **Explicit commercial provenance:** distinguish human-approved commercial priority (`Priority status: confirmed`) from evidence-inferred proposal (`proposed`) and unranked items (`pending`). Never mark a model proposal `confirmed` without explicit human approval.
   - Apply the removal test to each candidate. If the journey still works and the hypothesis remains measurable without it, defer it unless a binding constraint or dependency requires it. Retest the remaining set after each removal. Record reasons in PBB Priority reason. If no viable measurement exists, propose a smaller experiment or record the gap before requesting approval.
   - For each wave link the outcome, riskiest assumption, metric, observation window, evidence owner and decision rule from [adaptive discovery](../discovery.md). Reassess later waves against actual results.
2. **Review MVP boundary and partial-delivery lifecycle impact with participant.**
   - Present the proposed wave table (wave objective, validation hypothesis, included PBIs/capabilities, and deferred items) one material trade-off question at a time.
   - If non-MVP PBIs remain in discovery (`Deferred PBIs` != `none`), clarify whether they stay parked on this `change` (keeping `change.state` at `discovery` per [../lifecycle.md](../lifecycle.md)) or should be split by explicit human decision into a separate linked `change:*` record for independent lifecycle tracking.
3. **Synchronize PBB `sequencing` slice, `roadmap.md`, and checkpoint (`M06`).**
   - When a PBB package is active (`PBB ID` != `none`), invoke [pbb-design](../../../pbb-design/SKILL.md) in its **`sequencing` slice** to update `Delivery rank`, `Priority status`, `Priority reason`, and affected `Decision refs` in the [working package](00-bootstrap.md#work-on-a-pbb-package), and record **mandatory** `- Selected PBIs:` (`all` or `pbb:<pbb-id>:PBIxx, ...`) plus `- Deferred PBIs:` (`none` or `pbb:<pbb-id>:PBIxx, ...`) in `## UPSTREAM CHECKPOINT`.
   - Reconcile baseline and update `00-project-status/roadmap.md` (`scopes: []`) Wave Sequencer (`Wave 1 — MVP`, `Wave 2…`, `Deferred`) with each wave's business objective, validation hypothesis, linked `change:*` / `capability:*` IDs, and derived status (`pending`, `in_progress`, `completed`/`archived`) when authorized.
   - Set `Sequencing: completed`, `Latest milestone: M06`, increment `Checkpoint revision`, and validate via `memory_graph.py --write --expect ...` and `--check`.
