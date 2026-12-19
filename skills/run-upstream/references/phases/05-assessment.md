# Phase 05 — Assessment (Value, Effort, Uncertainty, and Feasibility)

Evaluate Lean Inception business value, UX value/clarity, relative effort, confidence/feasibility, risks, and dependencies across candidate functionalities and PBIs without fabricating technical architecture or delivery schedules.

## Inputs and selective entry (`assessment` mode)

- Candidate `FNxx` / `PBIxx` items from `03-product/design/backlogs/<pbb-id>/PBB.md` (`M04`), **or**—in standalone `assessment` mode without a PBB—living `01-business/capabilities/*` slices and `change` scope items (leaving unvisited earlier phases `pending`).
- Known `project:*` federation pointers, `04-architecture/` shared contracts, `00-project-status/risks.md`, `00-project-status/dependencies.md`, and `concurrent_changes`.

## Facilitation steps

1. **Rate each candidate slice across the Lean Inception review matrix.**
   - **Business value:** `$` / `$$` / `$$$` (`Low` / `Medium` / `High`) relative contribution to `## OBJECTIVE` and business outcomes.
   - **UX value & clarity:** `Low` / `Medium` / `High` user-experience impact and interaction clarity for target personas.
   - **Relative effort:** `E` / `EE` / `EEE` qualitative relative effort—never invent tech stacks, story-point commitments, SLAs, or calendar dates without grounded evidence.
   - **Confidence / feasibility:** `High (Green)` — behavior and constraints understood; `Medium (Yellow)` — bounded unknowns manageable in refinement; `Low (Red)` — critical business, UX, or technical unknowns. Cross-check candidate slices against confirmed `02 — Vision` quality trade-offs to flag misalignment early.
   - **Uncertainty routing & dependencies:** classify every open uncertainty explicitly into:
     - **Business** → route to stakeholder decision / `pbb-design` (`Qxx`).
     - **UX** → route to `07 — Prototyping` (`ui-prototype` / `read-ui-prototype`).
     - **Technical** → route to `09 — Handoff` (`scope-refinement`).
     Record functional prerequisites between slices and cross-change dependencies on `concurrent_changes`.
2. **Resolve high-risk (`EEE` / `Low` confidence) trade-offs (one material question at a time).**
   - Recommend concrete risk-reduction actions for `Red` or oversized `EEE` slices: (a) reopen `04 — Design` (`pbb-design` `selective-review` slice) to split independent outcomes preserving retired `Origin` IDs, (b) schedule targeted validation in `07 — Prototyping`, or (c) defer/park uncertain slices outside the MVP.
3. Request M05 with the assessment matrix, categorized uncertainties, confirmed cross-initiative risks, dependencies and blockers.
