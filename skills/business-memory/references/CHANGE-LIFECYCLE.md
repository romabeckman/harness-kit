# Change lifecycle, archival, splitting, and sanitization

Business Memory owns domain-level continuity, not the downstream execution engine. `run-downstream` owns its feature/task states, scores, rework, phases, and resume logic — never mutate those through `business-memory` or mirror the full task table. A validated downstream feature is not proof of deployment or business adoption.

## Lifecycle

```text
proposed → discovery → ready_for_refinement → refining → ready_for_implementation → in_development → validated → delivered
```

Explicit terminal/parked dispositions: `deferred`, `cancelled`.

| State | Minimum evidence |
| --- | --- |
| `proposed` | Identifiable request or initiative |
| `discovery` | Active scoped PBB/discovery |
| `ready_for_refinement` | Relevant PBB `ready_for_refinement`, core business decisions available |
| `refining` | Actual active `scope-refinement` work |
| `ready_for_implementation` | Relevant specs, acceptance, and dependencies checked; record authorization separately |
| `in_development` | Actual execution/implementation evidence |
| `validated` | Scope-matching successful validation gate with revision and result |
| `delivered` | Confirmed release/deployment or other agreed delivery evidence with environment/scope |
| `deferred` / `cancelled` | Supported disposition and authority |

- **Separation of concerns:** Business approval, implementation commitment, development state, and operational effectiveness are separate; keep authority and effective dates with business rules, never with development status. Partial validation in one project never completes other slices.
- **Blockers & regression:** Keep blockers separate from `state`. Record failed checks with affected scope and next action instead of silently marking complete. Reopen earlier phases when evidence invalidates prior results, preserving the reason and prior verification in `## HISTORY`.
- **Anti-promotion guardrails:** Never promote automatically from rank, date, task count, model answer, generated file, or unverified claim. Newer observations of an older state must not overwrite newer verified evidence. When sources conflict or are inaccessible, mark the assessment stale/conflicted/unknown in prose, preserve last verified state, and state what reconciles it.

## Continuity buckets and archival

Scope Graphs classify every scoped `change` into three continuity buckets while keeping history consultable:

| Bucket | Location & state rules |
| --- | --- |
| `pending` | `00-project-status/changes/<id>.md` with state `proposed` or `deferred`. |
| `in_progress` | `00-project-status/changes/<id>.md` with state `discovery`, `ready_for_refinement`, `refining`, `ready_for_implementation`, `in_development`, `validated`, or unarchived `delivered`/`cancelled`. |
| `archived` | `00-project-status/changes/archived/<id>.md`; **requires** terminal state `delivered` or `cancelled`, `blocked: false`, and no `read: must` routing. |

### Archival Gate (`consolidate`, `sync`, or explicit `archive`)

Archive automatically during `consolidate` or `sync`, or run `archive` explicitly, **only when all three conditions hold**:

1. Terminal `delivered` or `cancelled` state is backed by recoverable evidence, `blocked` is `false`, and every `DELIVERY PROGRESS` slice row is terminal (`delivered` or `cancelled`).
2. Every durable business rule, capability slice, process flow, approved UX baseline (`03-product/design/DESIGN.md` / `EXPERIENCE.md`, syncing `review_status: reviewed` in reviewed prototype `README.md` files), validated test catalog (`03-product/testing/<scope>.md`), and shared architecture/contract (`04-architecture/{system-landscape,domain-model,contracts,decisions}/`) from `00-project-status/` staging is promoted into `01`–`05` per the [consolidation routing table](CONSOLIDATION-RULES.md#consolidation-routing-table), directly linked living records reflect operational status and exclusions, and `00-project-status/overview.md` / `roadmap.md` are refreshed when affected.
3. Any unimplemented or split PBI/work slice has been moved to a separate `pending`/`in_progress` change or given a supported exclusion — never bury pending work inside an archived file.

**Pre-archival consistency closeout (REQUIRED before moving to `archived/`):**
- Update `## CURRENT STATE`, `## NEXT ACTION` (e.g., `None — archived as delivered.`), `## EVIDENCE`, `## DOWNSTREAM PHASE SUMMARY`, and — whenever completed upstream phases exist — `Consolidation: consolidated` (or explicit `waived` if the operator waived consolidation) in `## UPSTREAM CHECKPOINT` so no stale pre-archival text (`waived`, `deferred`, unresolved platform/scope, `Consolidation: not_applicable|pending`, or active `run-downstream` next action) contradicts the terminal state.
- Run `python scripts/bm.py coverage <business-root> --change change:<id>`: resolve all blocking `findings` (graph integrity and this change's staging/parity findings) before archival, proposing any missing canonical `project:<id>` record or reporting federation as unlinked. Non-blocking `external_findings` from other changes do **not** block archiving `change:<id>` — surface them as an alert and offer quick [pending sanitization](#pending-sanitization) now or later.

### Prototype Archival Gate and removal triggers

Keep prototype retention `lifecycle` (`active` | `retained` | `archived`) strictly orthogonal to visual `review_status` (`pending_review` | `reviewed` | `changes_requested`). Never create `03-product/design/prototypes/archived/`; Git holds historical files, Business Memory holds living UX baselines plus `active`/`retained` prototypes. Age alone never authorizes archival or deletion.

**Concrete removal triggers (no timers/cron):**

| Trigger | Operation | Default disposition |
| --- | --- | --- |
| Superseded or rejected variant | `07-prototyping` / `consolidate` | Candidate for immediate `archived` + removal once excluded/promoted UX knowledge is captured. |
| Terminal initiative (`delivered` / `cancelled`) | `archive` (or auto-archive in `consolidate` / `sync`) | **Default: `archived` (remove working copy).** `retained` is an explicit exception requiring justification and a live owner reference. |
| Orphaned, legacy, or unreferenced `retained` prototype | `review` → `archive` | `review` reports objective candidates; `archive` removes only with operator authorization. |

**Archival checklist (all applicable items REQUIRED before physical deletion):**

- [ ] Prototype is not required by any active (`pending` / `in_progress`) change.
- [ ] Reusable validated UX knowledge is promoted to `DESIGN.md` / `EXPERIENCE.md` (or `DESIGN-<scope>.md`, `EXPERIENCE-<scope>.md`, `design-system/*.md`), and rejected variants are marked `Excluded` when material.
- [ ] No active references depend on the prototype directory.
- [ ] Complete directory is recoverable from an immutable Git commit SHA (never `HEAD`, `local`, `unpinned`, or `provisional`) — verified by `archive`/operator outside `memory_graph.py`.
- [ ] Entry recorded in `## PROTOTYPE HISTORY` (`archived` with SHA and reason) and full locator (`repo:<repository>@<sha>:<path>`) recorded in `## EVIDENCE`.
- [ ] Physical deletion is explicitly authorized by the operator.

If commit recovery or deletion authorization is missing during `archive`, keep the working copy, leave the prototype marked pending removal in the gate report, and **never** delete silently.

### Semantic continuity at archival

Apply the [knowledge lifecycle closeout](KNOWLEDGE-LIFECYCLE.md#closeout) before moving the change. Delivery and outcome measurement have independent evidence.

### Reopening an archived item

When an existing feature, rule, or capability is revisited (e.g., modifying an operational coupon rule or payment flow), reopen rather than abandoning history (create a new `change` ID only for a genuinely distinct initiative):

1. Move `00-project-status/changes/archived/<id>.md` back to `00-project-status/changes/<id>.md`, preserving its stable `id`.
2. Set `state` to the resumed stage (`proposed` or `discovery` for business/rule redesign, `refining` for technical redesign, or `in_development` for direct implementation).
3. Update `## OBJECTIVE` and `## NEXT ACTION` for the new iteration.
4. **Add or reopen active work slice row(s) in `## DELIVERY PROGRESS`** (an active/reopened change cannot leave every slice in `delivered`/`cancelled`).
5. Record the reopening rationale in `## HISTORY` while retaining prior delivery evidence. Keep previously delivered behavior marked operational in `01`–`04` until the reopened change re-delivers. When an archived prototype is needed again, restore it from the immutable SHA in `## PROTOTYPE HISTORY` / `## EVIDENCE` (with operator authorization) and set its row back to `active`.

### Splitting a change

Split an initiative into independent `change:*` records whenever waves or deferred PBIs require separate delivery lifecycles.

- **PROHIBITED:** Create or keep an active "umbrella" / "parent" `change` holding a shared `PBB.md`, "inherited" upstream phases, shared `M09` authorization, or `## DOWNSTREAM PHASE SUMMARY` rows for other slice changes. Every active `change` MUST be self-contained (exclusive owner of its own `PBB.md`, `UPSTREAM CHECKPOINT`, `M09` handoff, `DELIVERY PROGRESS`, `DOWNSTREAM PHASE SUMMARY`, and archival lifecycle).
- **Partial split (keep Slice 1 on current change, extract remaining PBIs):** Remove extracted PBIs from the current change's `PBB.md`, `Selected PBIs`, `Deferred PBIs`, `TRACEABILITY`, and `DELIVERY PROGRESS`.
- **Full split (replace original change with N slice changes):** Promote or transfer durable `01`–`03` knowledge and any active prototype first (per Archival Gate and Prototype Archival Gate), mark the original change's `DELIVERY PROGRESS` slices `cancelled` (split rationale), and archive it as `state: cancelled` under `00-project-status/changes/archived/<id>.md` so it exits the active flow.
- **Autonomous slice setup:** Each resulting change MUST materialize its own sliced `PBB.md` (`00-project-status/pbb/<slice-change>/<slice-pbb>/PBB.md`, `PBB-Contract: 2`) with only its PBIs, applicable functionalities/personas, and relevant `Qxx` decisions. Reuse shared domain knowledge via canonical `01`–`04` records, record the split origin as provenance only in `## TRACEABILITY` / `## EVIDENCE` / `## HISTORY`, and sequence slices in `00-project-status/roadmap.md`.
- **Coordination edges only:** Use `depends-on` edges between changes exclusively for execution-order prerequisites (`wave2` after `wave1`). A `depends-on` edge is non-blocking coordination metadata and NEVER shares PBBs, inherits phases/handoffs, or routes downstream sync to another change.
- **Post-split execution order:** After a split, order resulting changes in `00-project-status/roadmap.md` by dependency prerequisites (first slice with no unsatisfied `depends-on`, then dependent waves in topological order). In `run-upstream`, focus on the first ready slice through `M07`–`M09` by default (leaving later slices materialized at `M06`); if the operator explicitly asks to finish upstream (`M07`–`M09`) for all split changes before coding, process them sequentially in that dependency order (each with its own `M09` binding and `publish-checkpoint`), then STOP with the ordered `/harness-kit:run-downstream change:<id>` commands.

### Pending sanitization

Use `sanitize` (standalone or as quick triage after `archive` / `review` / downstream reconciliation) to close pending items that are already resolved, consolidated, or no longer exist — directly in their canonical sources without creating a separate pending ledger:

1. Run `python scripts/bm.py pending <business-root> [--scope <scope>] [--change change:<id>]`. If `counts.total == 0`, report a clean state and stop.
2. Present the grouped active items (`hygiene`, `active_changes`, `domain_gaps`) and confirm per-item or batch dispositions with the operator: **resolved/consolidated**, **no longer exists / waive**, or **keep open**. **PROHIBITED:** auto-dismiss or edit without explicit operator confirmation.
3. Under write authorization, use the `fingerprint` returned by `--pending` with `--expect <id>=<fingerprint>` and apply only confirmed closures to the owning source:
   - `UNCONSOLIDATED_ARCHIVED_CHANGE`: set `Consolidation: consolidated` (when already promoted) or `Consolidation: waived` (when explicitly dismissed) + 1 dated `## HISTORY` entry with canonical role and reason.
   - `UNCONSOLIDATED_ARCHITECTURE_ATTACHMENT` / `MISSING_TEST_CATALOG_PROMOTION`: promote to canonical owners or set attachment `Status: consolidated` / `waived` / `superseded`.
   - `UNREGISTERED_LOCAL_PROJECT` / `PROTOTYPE_REVIEW_STATUS_MISMATCH`: register or unlink the local mapping / align `review_status`.
   - `active_changes` (`blocker`, `interview`, `deferred_pbi`, `phase`): clear resolved/obsolete rows or blockers on the active change and record the rationale in `## HISTORY`.
   - `domain_gaps` (`open_question`, `claim_gap`): remove resolved/obsolete `## OPEN QUESTIONS` items, resolve/supersede `knowledge` claims with evidence, or mark an abandoned record `lifecycle.status: retired` (no successor) / `superseded` with `superseded-by` edge (replaced by another same-type record) per [knowledge lifecycle](KNOWLEDGE-LIFECYCLE.md).
4. **Surgical closeout on archived changes (without reopening):** Permitted **exclusively** for hygiene metadata/status closures above (`Consolidation: consolidated | waived` + `## HISTORY` entry, or attachment `Status: consolidated | waived | superseded`). Preserve `Checkpoint revision` unchanged alongside `state`, `DELIVERY PROGRESS`, delivered scope, and `<!-- initiative: <sha256> --> <!-- semantic-rev: <N> -->`.
5. Run `bm.py write`, `bm.py check`, and `bm.py pending` to verify index health and confirm the chosen items are cleared. In read-only or autonomous mode, report pending output without editing files.
