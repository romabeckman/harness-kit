# Development state

Business Memory owns domain-level continuity, not the downstream execution engine. Record progress per change and its independently verifiable PBI/project slices. Use the existing `run-downstream` artifacts (`docs/product/BACKLOG.md`, `docs/product/DEVELOPMENT-STATE.md`, `docs/product/DECISIONS.md`, `docs/product/BOOTSTRAP-CONFIG.json`, relevant specifications/validation results) as sources when available. `run-downstream` owns its feature/task states, scores, rework, phases and resume logic. Never change those through business-memory or mirror the entire task table. A validated downstream feature is not proof of deployment or business adoption.

## Lifecycle

`proposed` → `discovery` → `ready_for_refinement` → `refining` → `ready_for_implementation` → `in_development` → `validated` → `delivered`.

`deferred` and `cancelled` are explicit dispositions. A blocker is separate from state; failed checks are recorded with the affected scope and next action, not silently marked complete. Reopen earlier phases when evidence invalidates the previous result; retain the reason and prior verification in the history. Do not automatically promote from a rank, date, task count, model answer, generated file, or unverified status claim. A new observation of an old state must not overwrite newer verified evidence. When sources conflict or are inaccessible, mark the assessment stale/conflicted/unknown in text, preserve last verified state and state what is needed to reconcile.

| State | Minimum evidence |
| --- | --- |
| proposed | Identifiable request or initiative |
| discovery | Active scoped PBB/discovery |
| ready_for_refinement | Relevant PBB ready_for_refinement, core business decisions available |
| refining | Actual active scope-refinement work |
| ready_for_implementation | Relevant specs and acceptance/dependencies checked; record authorization separately |
| in_development | Actual execution/implementation evidence |
| validated | Scope-matching successful validation gate, with revision and result |
| delivered | Confirmed release/deployment or other agreed delivery evidence, with environment/scope |
| deferred/cancelled | Supported disposition and authority |

Business approval, implementation commitment, development state and operational effectiveness are separate. Keep authority and effective date with business rules, not with development status. Partial validation in one project does not complete other slices.

## Continuity buckets and archival

Micro graphs classify every scoped `change` record into one of three continuity buckets so callers immediately distinguish queued, active and completed stages while keeping archived history available for consultation:

- **`pending`**: changes in `00-project-status/changes/<id>.md` with state `proposed` or `deferred` (not yet started or explicitly parked).
- **`in_progress`**: changes in `00-project-status/changes/<id>.md` actively progressing through discovery, refinement, development, validation, or awaiting final archival consolidation (`discovery`, `ready_for_refinement`, `refining`, `ready_for_implementation`, `in_development`, `validated`, plus unarchived `delivered`/`cancelled`).
- **`archived`**: changes moved to `00-project-status/changes/archived/<id>.md`. Archived changes must have terminal state `delivered` or `cancelled`, `blocked: false`, and no `read: must` routing.

Archive automatically during `consolidate` or `sync` whenever a terminal change satisfies the **Archival Gate**, or run `archive` explicitly:

1. Terminal `delivered` or `cancelled` state is backed by recoverable evidence and `blocked` is `false`.
2. Every durable business rule, capability slice, process flow, approved UX baseline and shared contract from the change is promoted into `01`–`05`, and affected living capabilities reflect operational status.
3. Any unimplemented or split PBI/work slice has been moved to a separate `pending`/`in_progress` change record or given a supported exclusion—never bury pending work inside an archived file.

Archived records remain permanently indexed for consultation **and can be reopened** whenever an existing feature, rule or capability is revisited (for example, altering an e-commerce coupon rule or payment flow):

- **Reopening an archived item**: move `00-project-status/changes/archived/<id>.md` back to `00-project-status/changes/<id>.md` preserving its stable `id`, set `state` to the resumed stage (`proposed` or `discovery` for business/rule redesign, `refining` for technical redesign, or `in_development` for direct implementation), update `## OBJECTIVE` / `## NEXT ACTION` for the new iteration, **add or reopen the active work slice row(s) in `## DELIVERY PROGRESS`** (an active/reopened change cannot leave every `DELIVERY PROGRESS` row in `delivered`/`cancelled` state), and record the reopening rationale in `## HISTORY` while retaining prior delivery evidence. Keep the previously delivered behavior marked operational in `01`–`04` until the reopened change is validated and delivered again. Create a separate new `change` ID only when the demand is a genuinely distinct initiative rather than a continuation or modification of an archived item.

## Change record

`00-project-status/changes/<id>.md` — one canonical record per demand; no duplicate record for the same scope. Metadata extends the document contract with required `state`, `blocked` (boolean), `projects` (unique existing project IDs, possibly empty), **non-empty `edges` targeting at least one non-status domain record** (such as an affected `capability:*`, `rule:*`, or `requirement:*`), and optional `priority` (string or null). Use a meaningful title and stable ID such as `change:chg-001`. Example only:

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

## NEXT ACTION
Concrete next activity or required decision, affected scope and owner if known.

## BLOCKERS
None observed in assessed scope, or list impediment, impact and next action.

## EVIDENCE
Recoverable sources with revision and what each supports. Qualify unknowns.

## HISTORY
Dated material transitions and rationale, preserving superseded evidence. Do not duplicate runtime logs.
````

The table is a checkpoint, not a new runtime ledger. Record independently verifiable slices only when useful for continuity. Overall validated/delivered requires all in-scope required slices at that level or a supported explicit scope exclusion; do not derive percentages without a meaningful denominator. For mixed progress record the aggregate conservatively and show exceptions. Update only on actual change or verified new material evidence. If a task is deferred, do not assume its dependency is satisfied. `overview.md`, `roadmap.md`, `dependencies.md` and `risks.md` are compact views of canonical records and established priorities, not competing status fields. Report stale or partial coverage; use links rather than copying full state.

## Upstream checkpoint and milestones

A `change` record optionally includes `## UPSTREAM CHECKPOINT` (typically after `## CURRENT STATE`) as the sole persistent orchestration ledger for collaborative upstream work (`run-upstream`). Existing changes without it remain valid. `UPSTREAM CHECKPOINT` is prohibited outside `type: "change"`, adds no keys to the v1 `memory` JSON block, and stores orchestration metadata and references only—domain decisions remain in `01`–`05`. Never create `docs/upstream/`, `workspaces/upstream/`, `UPSTREAM-STATE.json`, `UPSTREAM.md`, or `MVP-CANVAS.md` in any repository.

Required bullet fields (`- Label: value`) followed by a canonical 9-row phase table (`| Phase | Status |` or `| Phase | Status | Notes |`):

- `Mode`: `full` | `discovery` | `vision` | `design` | `assessment` | `sequencing` | `prototype` | `review` | `resume` | `handoff`.
- `Scope`: comma-separated lowercase scope slugs contained in `memory.scopes`.
- `Current phase`: `bootstrap` | `discovery` | `vision` | `personas` | `design` | `assessment` | `sequencing` | `prototyping` | `synthesis` | `handoff`.
- `Baseline revision`: pinned domain revision or explicit `provisional:<token>` / `unpinned:<reason>` (never `none` or `null`).
- `Last reconciled revision`: verified reconciled domain revision, or `none` | `unreconciled` | `provisional[:<token>]` when shared reconciliation is pending or remote baseline is unavailable.
- `Latest milestone`: `M00`–`M09` (`none` valid only during `bootstrap`), optionally qualified with `(partial)`, `(waived)`, `(reopened)` and/or `— <label>`. Milestones are non-linear review events (`M00` Context loaded, `M01` Discovery reviewed, `M02` Vision reviewed, `M03` Users and journeys reviewed, `M04` PBB reviewed, `M05` Assessment reviewed, `M06` MVP sequenced, `M07` Prototype reviewed, `M08` Synthesis reviewed, `M09` Handoff recorded), not mandatory maturity gates.
- `Checkpoint revision`: positive integer (`>= 1`) incremented per checkpoint write (informational sequence; enforce optimistic concurrency via VCS revision and `--expect <id>=<fingerprint>`).
- `PBB ID`: `none` or active PBB Contract 2 package slug (`<= 20` characters, lowercase ASCII/digits/hyphens). `change-id` and `pbb-id` need not match; reference any secondary packages in `## TRACEABILITY` without ambiguity over the active package.
- `Artifact`: `none` or primary working-artifact locator (`[repo:]<repo>@<rev>:<path>` or `unpinned:<path>`); must reference `docs/pbb/<pbb-id>/` when `PBB ID` != `none`.
- `Artifact availability`: `none` (requires `Artifact: none` and `PBB ID: none`) | `shared` (requires immutable `[repo:]<repo>@<rev>:<path>`, never `unpinned:` or mutable `HEAD`/`local`/`provisional`) | `local_only` | `unavailable`.
- `Consolidation`: `not_applicable` | `pending` | `partial` | `consolidated` | `conflict_blocked` | `failed`.

Optional bullet fields: `Baseline snapshots` (`none` | comma-separated `<record-id>=<16-hex-fingerprint>` tracking consulted domain record fingerprints for selective `stale` invalidation), `Sync` (`not_applicable` | `local_only` | `pending` | `synced` | `failed`), `Prototype` (`none` | `waived (<justification>)` | `<locator> (<low|medium|high>, <static|scripted|functional>[, <pending_review|reviewed|changes_requested>])`), `Selected PBIs` (`none` | `all` | comma-separated `pbb:<pbb-id>:PBIxx`), `Deferred PBIs` (`none` | comma-separated `pbb:<pbb-id>:PBIxx` disjoint from `Selected PBIs`), `Handoff target` (`none` | `pause` | `scope-refinement` | `run-downstream` | `direct-development`), and `Handoff authorization` (`none` | `pending` | `authorized (<decision-or-evidence-locator>)`).

Canonical phase rows in fixed order: `Discovery`, `Vision`, `Personas`, `Design`, `Assessment`, `Sequencing`, `Prototyping`, `Synthesis`, `Handoff`. Valid phase statuses: `pending`, `in_progress`, `awaiting_review`, `completed`, `skipped`, `deferred`, `blocked`, `stale`.

Enforced invariants (`memory_graph.py --check`):
1. Separate **Checkpoint** (working continuity, unconfirmed hypotheses, open conflicts), **Consolidation** (authorized promotion of durable knowledge to `01`–`05`), and **Sync** (shared publication). Record checkpoints even on pause, conflict, or consolidation failure without claiming false shared completion. When an original PBB/prototype is `unavailable`, resume business context from semantic synthesis in the change, mark unavailability explicitly, and resolve artifact access before operations requiring the original file.
2. Every `skipped` phase requires explicit justification in table `Notes`, `Prototype: waived (...)`, or `## HISTORY`; a `waived` prototype cannot mark `Prototyping` as `completed`.
3. Any `blocked` phase or `blocked: true` change requires an active impediment in `## BLOCKERS`.
4. Completing `Sequencing` (`M06` unless `(partial)`/`(reopened)`) when `PBB ID` != `none` requires non-empty `Selected PBIs` (`all` or `pbb:<pbb-id>:PBIxx`). Partial handoff (`Deferred PBIs` != `none`) keeps unselected PBIs in discovery; `change.state` cannot advance past `discovery` unless deferred PBIs are split into a separate linked `change:*` record.
5. Completed `Handoff` (or `M09` unless `(reopened)`) requires reconciled baseline (`Last reconciled revision` not `none`/`unreconciled`/`provisional`, matching live scope `baseline_fingerprint` when a 16-hex fingerprint is used, and every `Baseline snapshots` entry matching its live domain record fingerprint), non-failed/non-conflicted `Consolidation`/`Sync`, `shared` availability for any referenced `Artifact` (and pinned locator for any generated `Prototype`), no `blocked` or `stale` phases, non-`none` `Handoff target`, explicit `authorized (...)` `Handoff authorization` for `scope-refinement`/`run-downstream`/`direct-development`, and a PBB package plus `Selected PBIs` when targeting `run-downstream`. Handoff gate approval never auto-promotes delivery lifecycle without matching execution evidence.

## Parallel changes and optimistic reconciliation

Multiple active changes may target the same scope and baseline concurrently (such as two checkout discoveries with distinct `change:*` IDs, checkpoints, and `docs/pbb/<pbb-id>/` packages). Read the shared domain baseline without duplicating domain files per initiative.

Reconcile mandatory checkpoints on resume, before consolidating domain records, before declaring shared knowledge updated, and before handoff:
1. Run `--retrieve --change <change-id>` (and `--retrieve --impact <record-id>` for touched records) to compare `Baseline revision` / `Last reconciled revision` and 16-hex content fingerprints against current canonical records and `concurrent_changes` (`shared_scopes`, `shared_targets`).
2. Classify concurrent mutations: consolidate `independent` updates; merge `complementary` updates without loss; block conflicting promotion on `contradictory` rules/decisions, keeping each proposal in its own change pending human decision; mark only genuinely affected phases `stale` on `outdated_baseline`; link `dependent` changes and recheck sequencing; propose human coordination on scope `overlap` (never auto-merge initiatives); allow provisional work when remote baseline is unavailable without declaring reconciliation or final handoff complete.
3. Protect concurrent edits to the same change or domain records via expected-revision checks (`--expect <id>=<fingerprint>` and non-forced VCS push/CAS). When working artifacts and business memory live in separate repositories, publish the recoverable artifact revision first, then record its `shared` reference in the change, logging any partial failure for reconciliation on resume.

## Wave sequencer (`00-project-status/roadmap.md`)

Structure `roadmap.md` as a lightweight Lean Inception **Wave Sequencer** (`Wave 1 — MVP`, `Wave 2`, `Wave 3…`, plus `Deferred`) linking `change:*` and `capability:*` IDs across successive increments:

- State each wave's target business objective and validation hypothesis.
- Group coherent changes per wave, balancing uncertainty and respecting functional prerequisites without duplicating `run-downstream` task tables.
- Reflect each wave's derived status (`pending`, `in_progress`, `completed`/`archived`) from its linked change records so product continuity across past, active and upcoming stages stays visible in one view.

## Project record and optional nano

`00-project-status/projects/<project-key>.md` extends base metadata with required `repository` (confirmed identity or null), optional `memory` object containing exactly `graph`, `digest`, `revision` (string or null). For example:

````markdown
# Payment service

```memory
{"id":"project:payment-service","type":"project","scopes":["payment","billing"],"repository":"company/payment-service","memory":{"graph":"docs/.graph.json","digest":"docs/.digest.md","revision":null}}
```

## RESPONSIBILITY
Business capabilities and boundaries, with canonical references.

## CURRENT STATE
Verified delivery/development summary and active change IDs; distinguish planned from operational. Record checked revision and stale/unknown status.

## EVIDENCE
Repository, project-memory and actual delivery sources as applicable.
````

Do not supply a nano pointer if repository identity is unknown. The macro indexes the project record, and micros reference it. Existing technical memory remains owned by project-memory. Only resolve remote references through an authorized checkout or connector. No path traversal, implicit cloning, or writes to external projects.
