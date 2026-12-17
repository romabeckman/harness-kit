# Phase 04 — Design (PBB Functionalities, PBIs, Rules, and Traceability)

Elaborate functionalities, Product Backlog Items (PBIs), business rules, exceptions, dependencies, and acceptance criteria by orchestrating `pbb-design` incrementally while keeping PBB Contract 2 intact.

## Inputs

- Grounded problem, vision, personas, and journeys (`M01`–`M03` or retrieved domain/PBB baseline).
- Canonical `01-business/capabilities/`, `01-business/rules/`, `01-business/policies/`, and `04-architecture/contracts/` records for the scope.

## Facilitation steps

1. **Reconcile against living capabilities and operational rules.**
   - Inspect operational vs. pending slices in `01-business/capabilities/` and numbered `R1…` obligations in `01-business/rules/`. Surface any contradiction between requested behavior and active rules before drafting PBIs.
2. **Elaborate backlog incrementally via `pbb-design` (`design` / `selective-review` slices).**
   - Invoke [pbb-design](../../../pbb-design/SKILL.md) in its **`design` slice** (Steps 5–8) when building or expanding the backlog, or its **`selective-review` slice** when revising targeted `FNxx`/`PBIxx`/`FLxx`/`rules.md` items (for example after prototype feedback or baseline drift). Pass the `business-memory retrieve` packet and active `PBB ID` (`<= 20` characters):
     - `## 5. Functionalities` (`FN01…`) and `details/FNxx.md` when warranted.
     - `## 6. Product Backlog` (`PBI01…`) with observable `Outcome`, `Benefit`, `Journey step`, `Basis`, `Decision refs`, `Refinement state` (`ready_for_refinement` vs. `needs_clarification`), and `Next action`.
     - Shared or complex business rules/exceptions (`rules.md` when modular), `decisions.md`, `coverage.md`, and `## 7. Traceability`.
   - Ask one material question at a time for core behavioral ambiguities (`Q01…`). Preserve retired PBI IDs via `Origin` when splitting items; never reassign IDs. Consume `pbb-design`'s structured return summary (`ready_for_refinement` vs. `needs_clarification` PBIs, human-validated `Qxx` candidates, `Axx` hypotheses, and `Sxx` evidence).
3. **Review, consolidate approved rules/capabilities, and checkpoint (`M04`).**
   - Verify PBB internal traceability and read-back reconstruction per `pbb-design` validation rules.
   - Reconcile baseline ([../concurrency.md](../concurrency.md)) and promote **only** human-approved durable capabilities, requirements, and atomic business rules (`R1…`, marking incoming target clauses `[Pending delivery: change:<id>]` at the top of `## KNOWLEDGE` and citing `claim:*` ontology entries where consequential; keep unapproved assumptions as `hypothesis` with `gap`).
   - Update `change` `memory.edges` to include any newly affected canonical domain records, update `## TRACEABILITY` with qualified `pbb:<pbb-id>:PBIxx` references, set `Design: completed` (or `in_progress` / `awaiting_review` on partial review) and `Latest milestone: M04` (or `M04 (partial)`), increment `Checkpoint revision`, and validate via `memory_graph.py --write --expect ...` and `--check`.
