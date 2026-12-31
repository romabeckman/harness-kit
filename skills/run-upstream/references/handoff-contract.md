# Handoff Contract

The upstream handoff is **not** a new standalone document. It is the verified, reconciled set of canonical references already persisted across the `change` record (`00-project-status/changes/<id>.md`), consolidated `01`–`05` domain records, and—when applicable—the persisted PBB Contract 2 package (`00-project-status/pbb/<change-id>/<pbb-id>/PBB.md` and companions).

## Required handoff record fields

Before recording `M09 — Handoff recorded` (`Handoff: completed`), ensure the `change` record (`## UPSTREAM CHECKPOINT`, `## OBJECTIVE`, `## CURRENT STATE`, `## TRACEABILITY`, `## NEXT ACTION`, `## BLOCKERS`, `## EVIDENCE`, `## HISTORY`) explicitly captures:

1. **Identity & objective:** `change:<id>`, target business outcome, and product/vision boundaries.
2. **Scope selection:** `Selected PBIs` (`all` or explicit `pbb:<pbb-id>:PBIxx` list) and `Deferred PBIs` (any PBIs remaining in discovery on partial handoff).
3. **Persisted package & prototype provenance:** `PBB ID`, immutable `Artifact` locator (`[repo:]<business-repo>@<rev>:00-project-status/pbb/<change-id>/<pbb-id>/PBB.md`) with `Artifact availability: shared` whenever a PBB applies, and `Prototype` disposition (`none`, `waived (<justification>)`, or a pinned business-memory `03-product/design/prototypes/<change-id>/<slug>/README.md` locator with fidelity, behavior, review status and explicit non-production designation).
4. **Domain baseline & rules:** reconciled `Baseline revision` and `Last reconciled revision`, canonical `capability:*`, `rule:*`, `requirement:*`, `process:*`, and `design:*` IDs, governing atomic obligations/exceptions, and acceptance criteria.
5. **Risks, dependencies & accepted open items:** unresolved non-blocking assumptions/questions explicitly accepted for downstream refinement, plus cross-change/project dependencies.
6. **Destination & explicit authorization:** `Handoff target` (`pause` or `run-downstream`) and `Handoff authorization` (`authorized (<human-decision-or-request-locator>)` required for `run-downstream`).

Resolve locators against business-memory. Use the local exception below only when explicitly authorized. For selected UI work, pass the reviewed prototype README and its structural specification per [Phase 07](phases/07-prototyping.md), with the source revision or authorized local locator. A missing spec or unresolved review scope remains an explicit handoff gap. Apply the existing partial handoff rule when authorized.

## Destination gate matrix

Route **all** technical work to `run-downstream`. Name it in the authorization question, proposed target and next invocation, including for refinement only. Preserve that limit in the decision evidence. Downstream owns technical discovery, path selection (`Refined` vs. `Direct` and `infra/platform`) and execution. A need for refinement, local files, pending decisions or a generic "continue" never selects an alternate consumer or grants authorization. On resume, never transfer an existing authorization across targets.

Before offering a development selection and again at intake, verify the actual artifacts of the reviewed revision. To collect every pending gap in one pass without failing fast on the first blocker, run `python <business-memory>/scripts/handoff.py <business-root> 00-project-status/changes/<id>.md --audit` (add `--write-checklist` in writable sessions to persist `.temp/audit/<id>.md`, auto-cleaned once zero gaps remain). Resolve **all** `auto_gaps` in one turn and re-run `--audit` until `auto_gaps` is empty before presenting remaining `human_gaps` (such as Phase 09 A/B options). Then run `python <business-memory>/scripts/handoff.py <business-root> 00-project-status/changes/<id>.md` against the saved proposal before authorization and the current checkpoint before consumption. For a separately verified PBB checkout supply `--artifact-root <checkout>`. Exit 2 reports `BLOCKED` and the repair reason. Keep M09 pending, repair the source and repeat. Exit 0 with `structural_validation: PASSED` verifies local references and expands the proposed PBB selection. Report `blockers`. `handoff_eligible` covers completed shared handoffs; `local_exception_eligible` covers authorized `local_only` handoffs (`handoff_stale: false`, reconciled 16-hex `baseline_fingerprint`, and no blockers besides the partial-handoff notice). NEVER close M09 for `run-downstream` while `handoff_eligible` and `local_exception_eligible` are both `false` (e.g., while `Reconcile baseline and conflicts` remains). The checker always reports `development_authorized: false` because it cannot validate the human decision or start development. Authorization, revision binding and applicable phase gates below remain required. For a draft selection, use the same checks on the proposed scope before saving it as authorized.

For a rejected selection, report affected IDs and keep M09 pending. Resolve gaps upstream or offer an explicitly approved subset of independent ready PBIs. Move excluded items to Deferred PBIs only after that decision. Rebind authorization to the revised selection. If the operator wants to proceed with unresolved readiness gaps, end upstream with the verified change ID and the separate `run-downstream` invocation for [incomplete intake](../../run-downstream/references/bootstrap.md#incomplete-upstream-decision). Report the gaps and scope limits. Never issue a verified handoff packet for a failed check.

An approved local handoff requires evidence explicitly covering this workspace, scope and revision. A current local baseline may have `remote_provisional: true` while `handoff_stale: false`. Keep shared publication pending.

Before M09 and again at consumption, resolve the human decision locator. Compare its approved change ID, target, selected PBIs (expand `all` at the approved revision), and reviewed artifact or semantic revision against the requested handoff. Record this binding in existing decision evidence. Checkpoint-only updates do not change the approved content. For legacy evidence recover the binding from verified history. If absent, revoked or materially changed, retain `M09 (partial)` and request only the missing authorization. A syntactically valid authorization field alone is insufficient. Apply this check to local exceptions too. Exempt `pause`.

| `Handoff target` | Mandatory gate conditions | Lifecycle & consumer behavior |
| --- | --- | --- |
| `pause` (final vision / parked review) | Progress reviewed, checkpoint persisted, open gaps and next action explicit. | Stops cleanly without invoking downstream skills or implying implementation readiness. |
| `run-downstream` | Valid PBB Contract 2 package (`Artifact availability: shared` or authorized `local_only` exception), explicit `Selected PBIs` (`all` or `pbb:<id>:PBIxx`), no blocking business decisions (`needs_clarification`) on selected PBIs, reconciled baseline, and `Handoff authorization: authorized (...)`. | Passes selected PBI scope, pinned PBB locator, and `change-id` traceability without duplicating upstream state inside `docs/product/`. Downstream owns Technical Discovery, path selection and execution. |

## Hard prohibitions at handoff

- **Never** declare implementation readiness or `Handoff: completed` while `Consolidation` is `conflict_blocked` or `failed`, `upstream_consolidation_pending` remains unresolved for completed `Vision`/`Personas`/`Design`/`Synthesis` phases (promote approved staging knowledge to `01`–`03` marked `[Pending delivery: change:<id>]`, set `Consolidation: partial|consolidated`, then run `reconcile-baseline`), `Sync` is `failed`, `Last reconciled revision` is `none`/`unreconciled`/`provisional`, any phase is `blocked` or `stale`, essential working artifacts are `local_only` or `unavailable`, or mandatory business rules remain unknown.
  - *Single-workspace / local-only exception:* For a linked PBB when VCS commit/push is disabled or unauthorized in a single-workspace environment, keep `Artifact: unpinned:...`, `Artifact availability: local_only`, `Sync: local_only`, `Last reconciled revision: <16-hex baseline_fingerprint>` (from `--retrieve --change`), `M09 (partial)`, and `Handoff: awaiting_review` (never claim `shared` or `Handoff: completed`). If the operator explicitly authorizes local-workspace handoff (`Handoff authorization: authorized (<decision> — local_only accepted)`), `handoff.py` reports `local_exception_eligible: true` (`handoff_stale: false`) and downstream consumers accept the local package as a valid formal intake after verifying the decision evidence.
- An incomplete handoff does not confer authorization for integrated implementation. Apply the [downstream intake policy](../../run-downstream/references/bootstrap.md) when the operator separately invokes downstream.
- Consumers read the selected scope and return delivery evidence through business-memory sync. Publish checkpoint updates (including M09) via the `business-memory` skill CLI (`initiative_memory.py publish-checkpoint` / `publish` / `reconcile-baseline`) rather than ad-hoc edits.

## Consumer eligibility

For formal intake request the exact change via `--retrieve --change change:<id>` and verify the selected revision through business-memory. Require the requested target, explicit authorization, and either `handoff_eligible: true` (completed shared handoff) or `local_exception_eligible: true` (authorized `local_only` exception above). Require `handoff_stale: false`, empty drift, additions and domain conflicts, and verified persistent references. Do NOT treat `M09 (partial)` / `Handoff: awaiting_review` as an incomplete upstream handoff when `local_exception_eligible: true` and decision verification passes. For local prototypes without a PBB, use prototype availability and explicit local authorization with `Artifact: none`. Report failed gates with the affected IDs. Apply the destination matrix to the selected scope.

## Terminal handoff

After saving a verified handoff, including an eligible authorized local handoff, emit the result and STOP the upstream execution. This exit takes precedence over phase transition, resume and autonomous continuation. NEVER invoke, delegate to or start a consumer or implementation in the same execution, even if the operator approved the target or requested end-to-end delivery. Exception for an explicit multi-slice split where the operator asked to complete upstream for all slices: advance sequentially in dependency order per [splitting a change](../../business-memory/references/CHANGE-LIFECYCLE.md#splitting-a-change), save each slice's own verified `M09`, then emit the ordered `/harness-kit:run-downstream change:<id>` list and STOP.

Use [Explicit pause or completion](../templates/participant-messages.md#explicit-pause-or-completion). State that `run-upstream` has ended. Report the verified change ID, handoff status, prepared scope and remaining limits. For downstream intake, show `/harness-kit:run-downstream change:<id>` with the verified ID and explain that intake checks readiness and helps choose the technical route.

On integrated resume, treat a saved `scope-refinement` or `direct-development` target as historical evidence. Preserve the recorded target, authorization and limits. At closure, offer `run-downstream` intake even for partial M09. Never recommend the saved standalone command based on history alone.

In Interactive mode, append one optional transition choice in the operator's language (one option per line per [multiple-choice prompts](../../shared/workflow-boundaries.md#multiple-choice-prompts), e.g., `A. Iniciar o run-downstream agora` / `B. Deixar para depois`, asking which option the operator chooses), then STOP. Apply this invitation also when closing with incomplete intake, identifying the pending checks. Skip the invitation for an explicit pause, an explicit standalone request in the current invocation, a settled transition choice or Autonomous mode.

The answer never affects upstream completion. On acceptance start a separate `run-downstream` execution in the next turn with the verified change ID and existing restrictions. Deferral or silence leaves the saved result available for later. Handoff approval alone never starts downstream. Accepting intake grants neither risk acceptance nor implementation authority.

## Orchestrated handoff

After successful verification return this JSON. Use arrays of strings and null for absent locators. The verified change supplies the objective, business evidence, obligations, risks and remaining gaps. The caller renders the user-facing result per [Terminal handoff](#terminal-handoff) and ends the execution. Do NOT output conversational text in the packet.

```json
{"change_id":"change:<id>","change_path":"<path>","target":"pause|run-downstream","authorization":null,"selected_pbis":[],"deferred_pbis":[],"artifact":null,"prototype":null,"domain_ids":[],"gaps":[]}
```

Use `["all"]` for full selection. Include the evidence locator for each authorized destination.
