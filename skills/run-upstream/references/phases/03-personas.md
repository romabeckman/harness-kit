# Phase 03 — Personas and Journeys

Identify the actors/personas, their current vs. desired activities, responsibilities, pain points, expectations, and relevant end-to-end business journeys using `pbb-design` contracts and existing domain baselines.

## Inputs

- Grounded problem and vision boundaries (`M01`/`M02` or retrieved `03-product/` and `02-processes/` records).
- Existing `03-product/design/backlogs/<pbb-id>/` package when present.

## Facilitation steps

1. **Reuse canonical personas and flows first.**
   - Check retrieved `03-product/product-briefs/`, `03-product/user-journeys/`, and `02-processes/<scope>/` records. Reuse established domain actor names and glossary terms rather than inventing synonyms.
2. **Facilitate actor and journey gaps (`pbb-design` `personas` slice).**
   - Distinguish **external/market personas** (capture triggers, needs, and perception alongside activities) from **internal/operational personas** (focus on role, authority, current workflow, pain, and desired activity without forcing empathy-map exercises where operational clarity suffices).
   - Ask one material question at a time for unresolved actor authorities, handoffs, or journey branches (happy path, key alternatives, business exceptions, and relevant **off-system context steps** before/after system interaction that trigger or conclude the goal).
   - Invoke [pbb-design](../../../pbb-design/SKILL.md) in its incremental **`personas` slice** (Step 4, Step 8, and warranted `flows/FLxx.md`), passing the `business-memory retrieve` packet and the [working package](00-bootstrap.md#work-on-a-pbb-package) seeded from Business Design when available. Materialize or update `## 4. Personas` (`PE01…`: `Current activity`, `Desired activity`, `Problems`, `Expectations`, `Basis`) and modular journey companions without disturbing existing `PRxx`/`EXxx`/`Qxx` IDs. Consume `pbb-design`'s structured return summary to update traceability and uncertainties.
3. **Review, consolidate, and checkpoint (`M03`).**
   - Present actors and journey steps for participant review.
   - Promote only approved, reusable domain actor facts (`03-product/product-briefs/`), user journeys (`03-product/user-journeys/`), and business process flows (`02-processes/<scope>/`) via `business-memory` consolidation rules after baseline reconciliation.
   - Record active `PBB ID`, `Artifact`, and honest `Artifact availability` (`shared` only if pinned to a published VCS revision, otherwise `local_only`), set `Personas: completed` and `Latest milestone: M03`, increment `Checkpoint revision`, and validate with `memory_graph.py --write --expect ...` and `--check`.
