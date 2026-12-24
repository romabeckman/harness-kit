# Downstream phase records

## Record a phase

Before advancing, pausing or ending a phase, and after each execution slice returns, save or update the verified result and next action. Reuse the current authorized task or run record if it can be reopened across sessions. Otherwise, with write authority, use `docs/product/downstream/<slice-id>.md` under the validated technical state root. Allocate one stable filesystem-safe slice ID per verified scope and reuse it from the record on resume. Never write into the Business Memory tree from a technical workflow.

Record the slice ID, change ID and reviewed revision or independent scope reference, and verified project roots once. Keep the latest outcome for each phase and retain material supersessions or evidence already referenced. Reopen the record after saving. Use this Markdown shape:

```markdown
# Downstream: <slice-id>
- Scope: <change ID and reviewed revision, selected PBIs or independent scope>
- Architecture attachment: <00-project-status/architecture/<change-id>/ARCHITECTURE.md (status) via business-memory | local (below) | none (Quick Check clear)>
- Projects: <resolved project identities and paths>

| Phase | Status | Outcome and evidence | Next action |
| --- | --- | --- | --- |
| 00 Preparation | <status> | <handoff, workspace and authority checks; gaps> | <action> |
| 01 Analysis | <status> | <Technical Discovery (`Quick Check` or `Full Macro`), architecture decisions, slice split (`app` vs. `infra/platform`), non-functional constraints, interactive `scope-refinement` and path references; gaps> | <action> |
| 02 Execution | <status> | <returned TDD slices or tasks, changed artifacts, test evidence, Review & QA verdict, blockers> | <action> |
| 03 Reconciliation | <status> | <acceptance result, memory, sync and deployment disposition> | <action> |
```

When a `change:<id>` exists and `Full Macro Discovery` runs, store the macro summary and `## Technical Interview` exclusively in `00-project-status/architecture/<change-id>/ARCHITECTURE.md` through `business-memory` (see [architecture attachment lifecycle](../../business-memory/references/STATE-RULES.md#architecture-attachment-lifecycle)) and reference it above — never duplicate it locally. When no `change:<id>` exists (independent scope), record the macro summary and `## Technical Interview` directly in this local file (or in handback if read-only).

Use `completed`, `in_progress`, `paused` or `blocked`. Omit unstarted phases. Reuse executor and Project Memory records as evidence. Keep project-specific architectural decisions in Project Memory, tactical design and scenarios in their specifications, and implementation evidence with the executor. A phase record describes what occurred and links to those sources.

If writing is unavailable or the request is read-only, return the same record in the handback and state that it was not saved. Preserve all unsaved fields and the next action. Never claim a resumable saved record where none exists.

For a verified linked change, request [Business Memory phase-summary sync](../../business-memory/references/STATE-RULES.md#downstream-phase-summary) at the same boundary only under separate authority. Pass a short outcome and technical reference, without copying the technical record. If authority or persistence is missing, retain the summary in the handback or technical record and report synchronization pending. Never use a phase summary as approval or as evidence of a delivered slice.

## Strategic architecture

At Analysis, after each execution slice and during Reconciliation, check new or revised decisions against [area 04 ownership](../../business-memory/references/DOCUMENT-CONTRACT.md#layout-and-ownership). Revisit pending items on resume. Skip consolidation for project-only changes or unchanged evidence already consolidated.

For a verified Business Memory destination and explicit authority covering the affected records, request targeted [business-memory `consolidate`](../../business-memory/SKILL.md) in `04-architecture/`. Phase-summary and delivery sync permissions alone do not authorize consolidation. Pass the strategic impact, affected systems and consumers, scope or change ID, and project-qualified ADR or contract references. Distinguish proposed, approved and observed behavior. Reconcile implementation differences against the same canonical record.

Record the returned disposition and verified record reference in the phase outcome. Link it from any authorized change summary. If the destination, authority, evidence or verification is missing, or consolidation conflicts, report `pending` with the reason and next action in the phase record or handback. Preserve independent work.

## Analysis handback

1. Record the [Technical Discovery](architecture.md#013-technical-discovery-mandatory-proportional) outcome (`Quick Check` clear or `Full Macro` summary, topology, boundary contracts, NFRs, rollout/rollback, slice split), applicable architecture decisions, unanswered questions and the [path decision line](../templates/execution-selection.md). Keep a recommendation distinct from an authorized choice.
2. For selected **Refined**, or when the operator explicitly requests and authorizes refinement as part of analysis, run [`scope-refinement`](../../scope-refinement/SKILL.md) in **interactive mode** before closing Analysis. Supply `${scope}`, `${projectPaths}`, `${domain}`, `${rules}`, the resolved **Technical Discovery** summary (settled macro decisions, boundary contracts, NFRs, exclusions — instruct it not to re-ask settled items) and any `business-memory` retrieval context when linked (`vision_guardrails`, `upstream_rules`, `ux_baseline`, `change:<id>`, `pbb:<id>:PBIxx`). Preserve provisional answers. Do not delegate during read-only analysis. Selecting a path alone does not grant new write authority.
3. Verify the returned design, cross-project alignment against the Technical Discovery boundary contracts (when `> 1` project), ordered tasks and test scenarios against the reviewed scope, project revisions, applicable rules and acceptance criteria. Record qualified references to the matching 001–004 files, task IDs and unresolved conflicts. Reuse a matching current set on repeat or resume. Hold affected work in Analysis when a required artifact or decision is missing.
4. Save the phase record and report its path, Technical Discovery status, selected or recommended path, `infra/platform` slices (if any), refinement status, blockers and next invocation. If the request is analysis only or implementation authority is missing, stop here. Otherwise use the recorded eligible choice and [dispatch](execution.md#02-dispatch).

## Resume

Resolve the saved technical record from the operator's reference or the verified change record (`## DOWNSTREAM PHASE SUMMARY`, including under `00-project-status/changes/archived/<id>.md` when auditing an archived change). If the retrieval packet omits the phase summary, read that section only from the resolved change file. For linked `Full Macro Discovery`, also read the owning `00-project-status/architecture/<change-id>/ARCHITECTURE.md` attachment (including its `## Technical Interview` rows and status). Revalidate the change, accepted scope, reviewed revision, project paths, current evidence, selected path and authority before resuming. Compare the reviewed scope and artifact revisions. A change file revision that differs only because a phase summary was saved does not invalidate the recorded scope. If an input changed materially, return affected work to the earliest affected phase. Preserve independent valid work. If prior path authorization cannot be verified, obtain a new choice before dispatch. A change summary is a locator and progress report, not an authorization or replacement for the technical record.
