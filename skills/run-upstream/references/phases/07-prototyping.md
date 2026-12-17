# Phase 07 — Prototyping

Assess whether a UI prototype is needed, select visual fidelity and behavior level independently, orchestrate `read-ui-prototype` and `ui-prototype` under `docs/pbb/<pbb-id>/ui-prototype/`, review findings, or record an explicit waiver.

## Inputs

- Grounded journeys, PBIs, or standalone UI feature/mockup context from `business-memory` (`03-product/design/` UX baselines), `docs/pbb/<pbb-id>/`, or user attachments—full prior discovery or full PBB generation is **not** required in `prototype` mode.

## Facilitation steps

1. **Assess prototype need or explicit waiver.**
   - Evaluate whether frontend scope, UX uncertainty (`M05`), or an explicit user request warrants prototyping.
   - **Waiver path:** if no UI applies or existing `03-product/design/` baselines suffice, confirm waiver rationale with the participant. Record `- Prototype: waived (<explicit justification>)`, set phase `Prototyping: skipped` (with justification in table `Notes` or `## HISTORY`), and record `Latest milestone: M07 (waived)`. **Never** mark `Prototyping: completed` when waived.
2. **Select mode, visual fidelity, and behavior level separately (`ui-prototype` & `pbb-design` `prototype` slice).**
   - Pass retrieved `business-memory` context (`03-product/design/` UX baselines, vision boundaries, approved rules), `change:<id>`, and associated `docs/pbb/<pbb-id>/` package (when present) to [ui-prototype](../../../ui-prototype/SKILL.md) (directly in standalone `prototype` mode when `PBB ID: none`, or through [pbb-design](../../../pbb-design/SKILL.md)'s `prototype` slice when linked to an active `PBB.md`):
     - **Visual source supplied:** run [read-ui-prototype](../../../read-ui-prototype/SKILL.md) first to produce the structural Markdown specification (`README.md`) when informing a generated prototype, or return the specification in read-only analysis; never invent illegible visual values.
     - **Generate mode:** confirm **visual fidelity** (`low`, `medium`, `high`) and **behavior level** (`static`, `scripted`, `functional`—`functional` only upon explicit operator request to exercise local logic; high fidelity never authorizes functional logic). Pass settled settings explicitly so `ui-prototype` does not re-ask.
   - **Destination & standalone tracking:**
     - When `PBB ID` != `none`: save under `<work-repository>/docs/pbb/<pbb-id>/ui-prototype/<prototype-slug>/` and index `README.md` in `PBB.md`.
     - When `PBB ID` == `none` (standalone `prototype` mode without creating a full `PBB.md` backlog): save under `<work-repository>/docs/pbb/<proto-pkg-slug>/ui-prototype/<prototype-slug>/` (keeping `PBB ID: none` since no `PBB.md` exists, while recording the prototype locator in both `Artifact` and `Prototype`, and tracking `Artifact availability` as `shared`, `local_only`, or `unavailable`).
3. **Review prototype, consume structured return, and handle feedback loops (`M07`).**
   - Consume `ui-prototype`'s structured return packet (entry path, `fidelity`, `behavior`, provisional/simulated states, omissions, `review_status` in `pending_review` | `reviewed` | `changes_requested`, and feedback/affected IDs).
   - While awaiting stakeholder inspection (`pending_review`), keep phase `Prototyping: awaiting_review` and record `- Prototype: <locator> (<fidelity>, <behavior>, pending_review)`.
   - After stakeholder review:
     - **`changes_requested`:** record `- Prototype: <locator> (<fidelity>, <behavior>, changes_requested)`. If findings affect only visual/prototype flow, iterate `Prototyping: in_progress`; if findings invalidate problem framing, personas/journeys, PBI rules, or wave sequencing, **reopen** the affected upstream phases (`in_progress`, running `pbb-design` `selective-review` when updating `PBB.md`), mark downstream/later completed phases and any prior `Handoff: awaiting_review` / `completed` as `stale` (resetting `Handoff authorization: pending`), and log the loop in `## HISTORY`.
     - **`reviewed`:** promote reusable UX baselines to `03-product/design/` (`DESIGN.md`, `EXPERIENCE.md`, attachments) **only** when human-approved, preserving fidelity, behavior level, provisional markers, and omissions. Set `- Prototype: <locator> (<fidelity>, <behavior>, reviewed)`, `Prototyping: completed`, and `Latest milestone: M07`, increment `Checkpoint revision`, and validate via `memory_graph.py --write --expect ...` and `--check`.
