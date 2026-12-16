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
