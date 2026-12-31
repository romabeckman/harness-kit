# Change record, upstream checkpoint, and parallel reconciliation

## Change record

Before drafting a new integrated change, resolve its domain anchor through [scoped retrieval](../SKILL.md#process). Reuse a matching canonical record. If none exists and the supplied objective identifies a capability, create only that [planned capability](DOCUMENT-CONTRACT.md#area-specific-ownership-rules) under local bootstrap authority. Cite the initial request as evidence. NEVER infer approval or delivery. Publish and verify its indexes before linking the change via `evolves`. On retry reuse the verified anchor. If evidence or authority is insufficient, return the specific gap before creation.

For a new integrated initiative, draft the template below including `DELIVERY PROGRESS` and the [checkpoint](#upstream-checkpoint-and-milestones) with M00 and all phases pending. Use a [managed operation](INITIATIVE-MEMORY.md#managed-operations). Run `python scripts/bm.py initiative prepare-bootstrap <business-root> change:<id> --candidate <op>/candidate.md` for preflight. For authorized creation run `create-bootstrap` with the same arguments. It validates and writes the change, publishes indexes and cleans up the draft. On `{"status":"BLOCKED","reason":"<reason>"}` correct the draft before retrying. Do NOT output conversational text from the CLI. Use this operation only for initial setup.

Path: `00-project-status/changes/<id>.md` — one canonical record per demand, never duplicate records for the same scope.

- **Metadata extensions (`memory` JSON):** Required `state`, `blocked` (boolean), `projects` (unique existing project IDs, may be `[]`), **non-empty `edges` targeting at least one non-status domain record** (e.g., `capability:*`, `rule:*`, `requirement:*`), optional `priority` (string or `null`), and optional `roles` (unique canonical slugs per [document contract](DOCUMENT-CONTRACT.md#canonical-roles-and-lgpd-attribution)). Use a meaningful title and stable ID such as `change:chg-001`.

Example (illustrative only):

````markdown
# Payment refund

```memory
{"id":"change:chg-001","type":"change","scopes":["payment"],"state":"in_development","blocked":false,"projects":["project:payment-service"],"priority":null,"edges":[{"target":"capability:payment","relation":"evolves"},{"target":"rule:payment-refund","relation":"implements"}]}
```

## OBJECTIVE
Allow eligible refunds; state expected business outcome/hypothesis and link canonical product and business requirements.

## CURRENT STATE
Last verified milestone, assessed revision/date, limitations, commitment/approval if known, and remaining **Business / UX / Technical** uncertainties (routing Business gaps to `pbb-design`, UX gaps to `ui-prototype`/`read-ui-prototype`, and Technical/context gaps to `scope-refinement`).

## TRACEABILITY
- Qualified PBB package and record IDs; scope-refinement specification; runtime feature IDs.
- Canonical requirement, rule, capability and dependency IDs.

## DELIVERY PROGRESS
| Qualified PBI / work slice | Project ID | State | Evidence / revision |
| --- | --- | --- | --- |
| pbb:refund:PBI01 | project:payment-service | in_development | repository@revision:path#record |

## INTERVIEW
| ID | Phase | Status | Question | Answer or pending detail | Source |
| --- | --- | --- | --- | --- | --- |
| Q01 | 01 | answered | Who requests a refund? | The buyer. | decision:refund-requester |
| Q02 | 01 | asked | Which payments qualify? | Awaiting finance review | - |
| Q03 | 04 | planned | How should a refusal appear? | - | - |

## NEXT ACTION
Q02 — Confirm payment eligibility with finance.

## BLOCKERS
None observed in assessed scope, or list impediment, impact and next action.

## EVIDENCE
Recoverable sources with revision and what each supports. Qualify unknowns.

## HISTORY
For new bootstrap, semantic and attachment events use `- TODAY [<role>]: <transition and rationale>` with canonical role or `unknown`. The scripts stamp the local execution date. Preserve existing dated entries and source dates in the description. Never include personal data or duplicate runtime logs.
````

### Interview

Use the example's `## INTERVIEW` table for integrated upstream changes. Legacy records remain valid. Store one row per distinct question in the participant's language. Keep stable change-local IDs across sessions and rewordings. Reserve retired IDs through history. Escape table delimiters and keep each row on one line. Use `planned`, `asked`, `partial` or `answered`. Record the permitted answer summary or missing detail and a recoverable source or decision ID when available. Apply [evidence privacy](DOCUMENT-CONTRACT.md#evidence-privacy). The [initiative history](INITIATIVE-MEMORY.md) retains the permitted original wording, answers and supersessions. Keep the table outside the checkpoint and reference the next actionable ID in `## NEXT ACTION` when applicable.

### Other change sections

- **Optional `## PROTOTYPE HISTORY` section:** Add when a `change` manages multiple prototype variants or any `retained`/`archived` prototype (existing changes without it remain valid). Use a 4-column table (`| Prototype | Lifecycle | Revision | Reason |`):
  - `Prototype`: repository-relative path ending in `/README.md` under `03-product/design/prototypes/`.
  - `Lifecycle`: `active` | `retained` | `archived` (independent from `review_status`).
  - `Revision`: immutable hex Git commit SHA (`7`–`40` hex chars) **REQUIRED** when `Lifecycle` is `archived` (prohibited: `HEAD`, `local`, `unpinned`, `provisional`); optional/`-` for `active`/`retained`.
  - `Reason`: concise rationale **REQUIRED** for `retained` and `archived`.
  - Pair every `archived` row with a full `repo:<repository>@<sha>:<path>` locator in `## EVIDENCE`. A `retained` prototype on an archived change requires either its `retained` row or a live reference from `DESIGN*.md` / `EXPERIENCE*.md` / `design-system/*.md` / an active `change` so `review` does not flag it as orphaned.
- **Checkpointing rules:** `DELIVERY PROGRESS` is a checkpoint for independently verifiable slices, not a runtime ledger. Overall `validated`/`delivered` requires all required in-scope slices at that level or an explicit supported exclusion; never compute percentages without a meaningful denominator. For mixed slices, state the conservative aggregate and list exceptions. Update only on verified change/evidence. A `deferred` task never satisfies a dependency.
- **Root status views:** `overview.md`, `roadmap.md`, `dependencies.md`, and `risks.md` are compact views of canonical records and priorities, never competing ledgers; link rather than copying full state, and report stale or partial coverage explicitly.

## Upstream checkpoint and milestones

A `change` record optionally includes `## UPSTREAM CHECKPOINT` (typically after `## CURRENT STATE`) as the sole persistent orchestration ledger for `run-upstream` (existing changes without it remain valid).

- **PROHIBITED:** Place `UPSTREAM CHECKPOINT` outside `type: "change"`, add keys to the v1 `memory` JSON block, store domain decisions there instead of `01`–`05`, or create `docs/upstream/`, `workspaces/upstream/`, `UPSTREAM-STATE.json`, `UPSTREAM.md`, or `MVP-CANVAS.md` in any repository.

### Required and optional bullet fields (`- Label: value`)

| Field | Status | Allowed values & constraints |
| --- | --- | --- |
| `Mode` | Required | `full` \| `discovery` \| `vision` \| `design` \| `assessment` \| `sequencing` \| `prototype` \| `review` \| `resume` \| `handoff` |
| `Scope` | Required | Comma-separated unique lowercase slugs contained in `memory.scopes`. For pre-domain `vision`/`proposed` initiatives whose target scope has no domain record yet, use `scopes: []` (or anchor a strategy/capability stub in that scope first) instead of assigning an unrelated scope. |
| `Current phase` | Required | `bootstrap` \| `discovery` \| `vision` \| `personas` \| `design` \| `assessment` \| `sequencing` \| `prototyping` \| `synthesis` \| `handoff` |
| `Baseline revision` | Required | Pinned domain revision, or explicit `provisional:<token>` / `unpinned:<reason>` (never `none` or `null`) |
| `Last reconciled revision` | Required | Verified reconciled revision (VCS revision or 16-hex `baseline_fingerprint` from `bm.py retrieve --change`; REQUIRED with `Sync: local_only` for `local_only` freshness), or `none` \| `unreconciled` \| `provisional[:<token>]` (never `null`) |
| `Latest milestone` | Required | `M00`–`M09` (`none` valid only during `bootstrap`), optional `(partial)`, `(waived)`, `(reopened)` and/or `— <label>`. Non-linear review events (`M00`–`M09`), not maturity gates. |
| `Checkpoint revision` | Required | Positive integer (`>= 1`) incremented per write (enforce concurrency via `--expect`) |
| `PBB ID` | Required | `none` or valid slug (`<= 20` chars, lowercase ASCII/digits/hyphens). Independent from `change-id`; list secondary packages in `## TRACEABILITY` without ambiguity. |
| `Artifact` | Required | `none` or `[repo:]<repo>@<rev>:<path>` / `unpinned:<path>`; when `PBB ID` is set, reference `00-project-status/pbb/<change-id>/<pbb-id>/PBB.md`. Use `none` without a PBB. Read historical `03-product/design/backlogs/` locators at their recorded revision. Legacy `docs/pbb/` checkpoints require migration. |
| `Artifact availability` | Required | `none` (requires `Artifact: none` and `PBB ID: none`) \| `shared` (requires immutable `[repo:]<repo>@<rev>:<path>`, never `unpinned:`/`HEAD`/`local`/`provisional`) \| `local_only` \| `unavailable` |
| `Consolidation` | Required | `not_applicable` \| `pending` \| `partial` \| `consolidated` \| `waived` \| `conflict_blocked` \| `failed` |
| `Baseline snapshots` | Optional | `none` or comma-separated `<record-id>=<16-hex-fingerprint>` for selective `stale` detection |
| `Sync` | Optional | `not_applicable` \| `local_only` \| `pending` \| `synced` \| `failed` |
| `Prototype` | Optional | `none` \| `waived (<justification>)` \| `<locator> (<low\|medium\|high>, <static\|scripted\|functional>[, <pending_review\|reviewed\|changes_requested>])`. Resolve the Business Design README independently of `Artifact`. |
| `Selected PBIs` | Optional | `none` \| `all` \| comma-separated `pbb:<pbb-id>:PBIxx` |
| `Deferred PBIs` | Optional | `none` \| comma-separated `pbb:<pbb-id>:PBIxx` (disjoint from `Selected PBIs`) |
| `Handoff target` | Optional | `none` \| `pause` \| `run-downstream` *(legacy read-only: `scope-refinement`, `direct-development` — prohibited for new handoffs)* |
| `Handoff authorization` | Optional | `none` \| `pending` \| `authorized (<decision-or-evidence-locator>)` |

### Phase table & enforced invariants (`bm.py check`)

Follow bullets immediately with a 9-row table (`| Phase | Status |` or `| Phase | Status | Notes |`) in fixed order: `Discovery`, `Vision`, `Personas`, `Design`, `Assessment`, `Sequencing`, `Prototyping`, `Synthesis`, `Handoff`. Valid statuses: `pending`, `in_progress`, `awaiting_review`, `completed`, `skipped`, `deferred`, `blocked`, `stale`.

1. **Operation separation:** Keep **Checkpoint** (working continuity, unconfirmed hypotheses, open conflicts), **Consolidation** (authorized durable `01`–`05` promotion), and **Sync** (shared publication) distinct. Write checkpoints even on pause, conflict, or consolidation failure without false shared completion. When original PBB/prototype is `unavailable`, resume from semantic synthesis, mark unavailability explicitly, and restore access before operations needing the original file.
2. **Skipped justification:** Every `skipped` phase requires explicit justification in table `Notes`, `Prototype: waived (...)`, or `## HISTORY`. A `waived` prototype cannot mark `Prototyping` as `completed`. Completion requires an explicit `reviewed` disposition backed by participant evidence.
3. **Active blockers:** Any `blocked` phase or `blocked: true` change requires an active impediment in `## BLOCKERS`.
4. **Sequencing & partial handoff:** Completing `Sequencing` (or `M06` unless `(partial)`/`(reopened)`) with `PBB ID` != `none` requires non-empty `Selected PBIs`. While `Deferred PBIs` != `none`, `change.state` cannot advance past `discovery` unless deferred PBIs are split per [splitting a change](CHANGE-LIFECYCLE.md#splitting-a-change).
5. **Completed handoff (`M09` unless `(partial)`/`(reopened)`):** Requires reconciled baseline (`Last reconciled revision` matching live scope `baseline_fingerprint` when 16-hex, and every `Baseline snapshots` entry matching its live record fingerprint), non-failed/non-conflicted `Consolidation`/`Sync`, `shared` availability for any referenced `Artifact`, pinned locator for any generated `Prototype`, no `blocked` or `stale` phases, non-`none` `Handoff target` (`pause` or `run-downstream`), explicit `authorized (...)` `Handoff authorization` for `run-downstream`, and both `PBB ID`/`Artifact` and `Selected PBIs` when targeting `run-downstream`. Use `M09 (partial)` while `Handoff` is `awaiting_review` (e.g., authorized `local_only` handoff without VCS commit). Gate approval never auto-promotes delivery lifecycle without execution evidence.

## Parallel changes and optimistic reconciliation

Multiple active changes may share one scope and baseline concurrently (with separate `change:*` IDs, checkpoints, and Business Design backlog packages) without duplicating domain files per initiative.

Reconcile mandatory checkpoints on resume, before consolidating domain records, before declaring shared knowledge updated, and before handoff:

1. Run `bm.py retrieve <business-root> --change <change-id>` (and `--impact <record-id>` for touched records) to compare `Baseline revision` / `Last reconciled revision` and 16-hex fingerprints against current canonical records and `concurrent_changes` (`shared_scopes`, `shared_targets`).
2. Handle each concurrent situation explicitly:

| Condition | Required action |
| --- | --- |
| `independent` | Consolidate without blocking unrelated initiatives. |
| `complementary` | Merge without information loss and revalidate. |
| `contradictory` rules/decisions | Block conflicting promotion (`Consolidation: conflict_blocked`); keep each proposal in its own change pending human decision. |
| `outdated_baseline` | Mark only genuinely affected phases `stale` and re-evaluate. |
| `dependent` changes | Link cross-change relationship and recheck sequencing. |
| Scope `overlap` | Propose human coordination; never auto-merge initiatives. |
| Remote baseline unavailable | Allow provisional work; do not declare reconciliation or final handoff complete. |

3. Guard concurrent edits to the same change or domain record using `--expect <id>=<fingerprint>` and non-forced VCS push/CAS. For checkpoint-only updates (including `M09` handoff recording), use `bm.py checkpoint` (`initiative_memory.py publish-checkpoint`, [INITIATIVE-MEMORY](INITIATIVE-MEMORY.md#cli)) or `bm.py reconcile-baseline` with the snapshot fingerprint. For non-checkpoint domain record edits, verify `bm.py check --expect <id>=<read-fingerprint>` before writing, then `bm.py write --expect <id>=<written-fingerprint>` and `bm.py check`. For attachment changes use [package publication](CONSOLIDATION-RULES.md#import-a-working-package) instead. Publish recoverable business-memory attachments before recording their pinned revision. Keep unpinned packages local and record sync failures for retry.

## Wave sequencer (`00-project-status/roadmap.md`)

Structure `roadmap.md` as a lightweight Lean Inception **Wave Sequencer** (`Wave 1 — MVP`, `Wave 2`, `Wave 3…`, plus `Deferred`) linking `change:*` and `capability:*` IDs: state each wave's business objective and validation hypothesis, group coherent changes balancing uncertainty and prerequisites without duplicating `run-downstream` task tables, and reflect derived wave status (`pending`, `in_progress`, `completed`/`archived`) from linked changes.
