# Development state

Business Memory owns domain-level continuity, not the downstream execution engine. Track progress per `change` and independently verifiable PBI/project slices using existing `run-downstream` artifacts (`docs/product/BACKLOG.md`, `docs/product/DEVELOPMENT-STATE.md`, `docs/product/DECISIONS.md`, `docs/product/BOOTSTRAP-CONFIG.json`, specs, validation results) when available. `run-downstream` owns its feature/task states, scores, rework, phases, and resume logic — never mutate those through `business-memory` or mirror the full task table. A validated downstream feature is not proof of deployment or business adoption.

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
- Run `memory_graph.py <business-root> --coverage --change change:<id>`: resolve all blocking `findings` (graph integrity and this change's staging/parity findings) before archival, proposing any missing canonical `project:<id>` record or reporting federation as unlinked. Non-blocking `external_findings` from other changes do **not** block archiving `change:<id>` — surface them as an alert and offer quick [pending sanitization](#pending-sanitization) now or later.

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

1. Run `python scripts/memory_graph.py <business-root> --pending [--scope <scope>] [--change change:<id>]`. If `counts.total == 0`, report a clean state and stop.
2. Present the grouped active items (`hygiene`, `active_changes`, `domain_gaps`) and confirm per-item or batch dispositions with the operator: **resolved/consolidated**, **no longer exists / waive**, or **keep open**. **PROHIBITED:** auto-dismiss or edit without explicit operator confirmation.
3. Under write authorization, use the `fingerprint` returned by `--pending` with `--expect <id>=<fingerprint>` and apply only confirmed closures to the owning source:
   - `UNCONSOLIDATED_ARCHIVED_CHANGE`: set `Consolidation: consolidated` (when already promoted) or `Consolidation: waived` (when explicitly dismissed) + 1 dated `## HISTORY` entry with canonical role and reason.
   - `UNCONSOLIDATED_ARCHITECTURE_ATTACHMENT` / `MISSING_TEST_CATALOG_PROMOTION`: promote to canonical owners or set attachment `Status: consolidated` / `waived` / `superseded`.
   - `UNREGISTERED_LOCAL_PROJECT` / `PROTOTYPE_REVIEW_STATUS_MISMATCH`: register or unlink the local mapping / align `review_status`.
   - `active_changes` (`blocker`, `interview`, `deferred_pbi`, `phase`): clear resolved/obsolete rows or blockers on the active change and record the rationale in `## HISTORY`.
   - `domain_gaps` (`open_question`, `claim_gap`): remove resolved/obsolete `## OPEN QUESTIONS` items, resolve/supersede `knowledge` claims with evidence, or mark an abandoned record `lifecycle.status: retired` (no successor) / `superseded` with `superseded-by` edge (replaced by another same-type record) per [knowledge lifecycle](KNOWLEDGE-LIFECYCLE.md).
4. **Surgical closeout on archived changes (without reopening):** Permitted **exclusively** for hygiene metadata/status closures above (`Consolidation: consolidated | waived` + `## HISTORY` entry, or attachment `Status: consolidated | waived | superseded`). Preserve `Checkpoint revision` unchanged alongside `state`, `DELIVERY PROGRESS`, delivered scope, and `<!-- initiative: <sha256> --> <!-- semantic-rev: <N> -->`.
5. Run `--write`, `--check`, and `--pending` to verify index health and confirm the chosen items are cleared. In read-only or autonomous mode, report `--pending` output without editing files.

## Change record

Before drafting a new integrated change, resolve its domain anchor through [scoped retrieval](../SKILL.md#process). Reuse a matching canonical record. If none exists and the supplied objective identifies a capability, create only that [planned capability](DOCUMENT-CONTRACT.md#area-specific-ownership-rules) under local bootstrap authority. Cite the initial request as evidence. NEVER infer approval or delivery. Publish and verify its indexes before linking the change via `evolves`. On retry reuse the verified anchor. If evidence or authority is insufficient, return the specific gap before creation.

For a new integrated initiative, draft the template below including `DELIVERY PROGRESS` and the [checkpoint](#upstream-checkpoint-and-milestones) with M00 and all phases pending. Use a [managed operation](INITIATIVE-MEMORY.md#managed-operations). Run `python scripts/initiative_memory.py prepare-bootstrap <business-root> change:<id> --candidate <op>/candidate.md` for preflight. For authorized creation run `create-bootstrap` with the same arguments. It validates and writes the change, publishes indexes and cleans up the draft. On `{"status":"BLOCKED","reason":"<reason>"}` correct the draft before retrying. Do NOT output conversational text from the CLI. Use this operation only for initial setup.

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

## Architecture attachment lifecycle

For linked initiatives needing macro/platform architecture discovery, `business-memory` owns the change-scoped working attachment at `00-project-status/architecture/<change-id>/ARCHITECTURE.md` (no `memory` JSON block; excluded from `.graph.json`). Neither `run-upstream` nor `run-downstream` writes this file directly.

- **Status lifecycle:** `draft` → `in_review` → `approved` → `consolidated` (or `superseded` / `waived`).
- **Contents:** Origin `change:<id>` and reviewed revision, affected `project:*` IDs, `## Technical Interview` (`TD01`, `TD02`, … with `planned|asked|partial|answered|deferred|unknown|retired` — preserving retired IDs and reasons), Mermaid topology, options/trade-offs, boundary contracts, conditional `## Data & API Dictionary (Delta)` (new or modified canonical entities, attributes, enums, PII/LGPD, owners, and shared exchange contracts when the change touches data models or APIs), NFRs/observability/FinOps, rollout/rollback, slice split (`app` vs. `infra/platform`), and `observed` vs. `planned` notes once implemented.
- **Link to the change:** Reference `00-project-status/architecture/<change-id>/ARCHITECTURE.md` from `## DOWNSTREAM PHASE SUMMARY` (under `phase-summary` sync authority, supplied automatically by `run-downstream` [linked memory sync](../../run-downstream/references/phase-records.md#linked-memory-sync)) without copying the full architecture or `TDxx` table into `changes/<id>.md`.
- **Consolidation & archival:** Under `run-downstream` [linked memory sync](../../run-downstream/references/phase-records.md#linked-memory-sync) (or explicit `business-memory consolidate`), promote approved durable decisions, canonical entities/attributes (`04-architecture/domain-model/`), shared exchange contracts (`04-architecture/contracts/{apis,events,data}/`), bounded contexts, and topology to living `04-architecture/` records marked `[Planned: change:<id>]` upon `01 Analysis` approval, then reconcile them to `[Observed]` (incorporating implementation/contract refinements) and mark the attachment `Status: consolidated` with links to those canonical owners at `05 Reconciliation` before archiving. Keep the attachment path stable and read-only after archival (matching `00-project-status/pbb/<change-id>/`); reopen the owning change before revising it.
- **Independent scope:** Without an owning `change:<id>`, no `00-project-status/architecture/` attachment is created in Business Memory.

## Testing attachment lifecycle

For linked initiatives entering `04 Testing`, `business-memory` owns the change-scoped working attachment at `00-project-status/testing/<change-id>/TEST-PLAN.md` (no `memory` JSON block; excluded from `.graph.json`). Neither `run-upstream` nor `run-downstream` writes this file directly.

- **Status lifecycle:** `draft` → `approved` → `executed` → `completed` (or `superseded` / `waived`).
- **Contents:** Origin `change:<id>` and reviewed revision, target/surface overview (no secrets), preconditions/out-of-scope limits, and the scenario table (`ID` `TC01…` | `Surface` | `Priority` | `Scenario (Given/When/Expected)` | `Source` | `Status` `PENDING|PASS|FAIL|BLOCKED|SKIPPED` | `Evidence`). Keep evidence concise and portable; never store raw logs, HTTP dumps, credentials or binary screenshots.
- **Link to the change:** Reference `00-project-status/testing/<change-id>/TEST-PLAN.md` from `## DOWNSTREAM PHASE SUMMARY` (`04 Testing`, under `phase-summary` sync authority supplied automatically by `run-downstream` [linked memory sync](../../run-downstream/references/phase-records.md#linked-memory-sync)). On verified completion, summarize accepted validation evidence in `## DELIVERY PROGRESS` / `## EVIDENCE` via automatic `delivery sync`.
- **Promotion & archival:** Validated durable scenarios **must not** stay locked in an archived change: once the operator approves `04 Testing`, promote durable validated `PASS` scenarios *in place* into living `03-product/testing/<scope>.md` (`Active` / `Superseded`, indexed by the Scope Graph) under `run-downstream` [linked memory sync](../../run-downstream/references/phase-records.md#linked-memory-sync) authority (or explicit standalone `business-memory consolidate` authority). Keep `00-project-status/testing/<change-id>/TEST-PLAN.md` (including its `## Run history` of `FAIL → fix → PASS` rounds) stable and read-only after archival; reopen the owning change before revising it.
- **Independent scope:** Without an owning `change:<id>`, no `00-project-status/testing/` attachment is created in Business Memory.

## Downstream phase summary

For `sync` with purpose `phase-summary`, require authority to update the resolved, active change (supplied automatically by `run-downstream` [linked memory sync](../../run-downstream/references/phase-records.md#linked-memory-sync) in writable sessions, or explicit standalone authorization) and verify the source change ID, reviewed revision, slice and affected projects against the supplied technical record. A grant can cover multiple phase summaries. If the record is archived, identity conflicts, the source cannot be verified, or the grant is missing, return `pending` with the reason. Do not reopen or create a change.

Use optional `## DOWNSTREAM PHASE SUMMARY` in the change body. Existing changes without this section remain valid.

| Slice | Phase | Status | Outcome | Technical reference | Next action |
| --- | --- | --- | --- | --- | --- |

Maintain one current row per stable downstream slice and phase (`00`–`05`; retain legacy `00`–`04` rows as read-only history on existing or archived records). Keep table rows contiguous with no blank lines inside the table, and preserve UTF-8 text. Update only the matching row for a material change. Use `completed`, `in_progress`, `paused`, `skipped` or `blocked` for the phase (use `skipped` for phases explicitly excluded/waived by the operator, with reason in `Outcome`). Keep route recommendations, operator decisions, planned verification and observed results distinct in the outcome. Use short business-facing descriptions and qualified technical references. Keep earlier technical evidence in the project record. Never include credentials, raw logs or full specifications.

Apply the existing [fingerprint checks](INDEX-RULES.md#cli-reference-scriptsmemory_graphpy) and whole-file budget before a write. Re-read and merge on drift, preserve other slices, and verify the saved row and indexes. Change only this section. Preserve metadata, upstream checkpoint, authorization, scope, evidence, delivery progress and archival state. A summary neither advances delivery lifecycle nor grants execution authority. Return the change locator, slice, phase and `saved`, `unchanged` or `pending` with reason. Apply [Sync and slice continuity](#sync-and-slice-continuity) separately to verified delivery results (authorized automatically by `run-downstream` [linked memory sync](../../run-downstream/references/phase-records.md#linked-memory-sync) at `05 Reconciliation`, or by explicit standalone authorization).

## Sync and slice continuity

1. Resolve the authorized change and source project. Verify each affected slice against downstream evidence with its project ID, revision or qualified local locator, and observed validation or delivery result. Apply the [lifecycle evidence requirements](#lifecycle). Record the environment and scope for deployment evidence, including `[SIMULATED_DEPLOY]` for verified simulated delivery.
2. Update `DELIVERY PROGRESS` and `EVIDENCE` with each newly verified slice result, even when the change cannot advance or archive. Whenever `DELIVERY PROGRESS` cites a registered `project:<id>` (present in `00-project-status/projects/`), add it to `memory.projects` in the same update so project parity never breaks `handoff.py --audit` or `--pending`. In `NEXT ACTION`, identify the remaining work and the condition blocking the aggregate transition or archive. Preserve the upstream checkpoint and decision history unless separately authorized to update them.
3. Evaluate aggregate state and the [Archival Gate](#archival-gate-consolidate-sync-or-explicit-archive) after reconciling the slice results. When a split or exclusion still needs authorization, keep the pending scope visible and record the required decision in `NEXT ACTION`. Reuse existing slice rows and evidence references on repeated sync.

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
| `Last reconciled revision` | Required | Verified reconciled revision (VCS revision or 16-hex `baseline_fingerprint` from `memory_graph.py --retrieve --change`; REQUIRED with `Sync: local_only` for `local_only` freshness), or `none` \| `unreconciled` \| `provisional[:<token>]` (never `null`) |
| `Latest milestone` | Required | `M00`–`M09` (`none` valid only during `bootstrap`), optional `(partial)`, `(waived)`, `(reopened)` and/or `— <label>`. Non-linear review events (`M00` Context loaded, `M01` Discovery, `M02` Vision, `M03` Users/journeys, `M04` PBB, `M05` Assessment, `M06` MVP sequenced, `M07` Prototype, `M08` Synthesis, `M09` Handoff), not maturity gates. |
| `Checkpoint revision` | Required | Positive integer (`>= 1`) incremented per write (informational sequence; enforce concurrency via VCS revision and `--expect <id>=<fingerprint>`) |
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

### Phase table & enforced invariants (`memory_graph.py --check`)

Follow bullets immediately with a 9-row table (`| Phase | Status |` or `| Phase | Status | Notes |`) in fixed order: `Discovery`, `Vision`, `Personas`, `Design`, `Assessment`, `Sequencing`, `Prototyping`, `Synthesis`, `Handoff`. Valid statuses: `pending`, `in_progress`, `awaiting_review`, `completed`, `skipped`, `deferred`, `blocked`, `stale`.

1. **Operation separation:** Keep **Checkpoint** (working continuity, unconfirmed hypotheses, open conflicts), **Consolidation** (authorized durable `01`–`05` promotion), and **Sync** (shared publication) distinct. Write checkpoints even on pause, conflict, or consolidation failure without false shared completion. When original PBB/prototype is `unavailable`, resume from semantic synthesis, mark unavailability explicitly, and restore access before operations needing the original file.
2. **Skipped justification:** Every `skipped` phase requires explicit justification in table `Notes`, `Prototype: waived (...)`, or `## HISTORY`. A `waived` prototype cannot mark `Prototyping` as `completed`. Completion requires an explicit `reviewed` disposition backed by participant evidence.
3. **Active blockers:** Any `blocked` phase or `blocked: true` change requires an active impediment in `## BLOCKERS`.
4. **Sequencing & partial handoff:** Completing `Sequencing` (or `M06` unless `(partial)`/`(reopened)`) with `PBB ID` != `none` requires non-empty `Selected PBIs`. While `Deferred PBIs` != `none`, `change.state` cannot advance past `discovery` unless deferred PBIs are split into a separate linked `change:*` record.
5. **Completed handoff (`M09` unless `(partial)`/`(reopened)`):** Requires reconciled baseline (`Last reconciled revision` not `none`/`unreconciled`/`provisional`, matching live scope `baseline_fingerprint` when 16-hex, and every `Baseline snapshots` entry matching its live record fingerprint), non-failed/non-conflicted `Consolidation`/`Sync`, `shared` availability for any referenced `Artifact`, pinned locator for any generated `Prototype`, no `blocked` or `stale` phases, non-`none` `Handoff target` (`pause` or `run-downstream` for new handoffs; never `direct-development` or `scope-refinement`), explicit `authorized (...)` `Handoff authorization` for `run-downstream` (and legacy `scope-refinement`/`direct-development` records only), and both `PBB ID`/`Artifact` and `Selected PBIs` when targeting `run-downstream`. Use `M09 (partial)` while `Handoff` is `awaiting_review` (e.g., authorized `local_only` handoff without VCS commit). Gate approval never auto-promotes delivery lifecycle without execution evidence.

## Parallel changes and optimistic reconciliation

Multiple active changes may share one scope and baseline concurrently (with separate `change:*` IDs, checkpoints, and Business Design backlog packages) without duplicating domain files per initiative.

Reconcile mandatory checkpoints on resume, before consolidating domain records, before declaring shared knowledge updated, and before handoff:

1. Run `--retrieve --change <change-id>` (and `--retrieve --impact <record-id>` for touched records) to compare `Baseline revision` / `Last reconciled revision` and 16-hex fingerprints against current canonical records and `concurrent_changes` (`shared_scopes`, `shared_targets`).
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

3. Guard concurrent edits to the same change or domain record using `--expect <id>=<fingerprint>` and non-forced VCS push/CAS. For checkpoint-only updates (including `M09` handoff recording), use `initiative_memory.py publish-checkpoint` ([INITIATIVE-MEMORY](INITIATIVE-MEMORY.md#cli)) or `reconcile-baseline` with the snapshot fingerprint. For non-checkpoint domain record edits, verify `--check --expect <id>=<read-fingerprint>` before writing, then `--write --expect <id>=<written-fingerprint>` and `--check`. For attachment changes use [package publication](CONSOLIDATION-RULES.md#import-a-working-package) instead. Publish recoverable business-memory attachments before recording their pinned revision. Keep unpinned packages local and record sync failures for retry.

## Wave sequencer (`00-project-status/roadmap.md`)

Structure `roadmap.md` as a lightweight Lean Inception **Wave Sequencer** (`Wave 1 — MVP`, `Wave 2`, `Wave 3…`, plus `Deferred`) linking `change:*` and `capability:*` IDs: state each wave's business objective and validation hypothesis, group coherent changes balancing uncertainty and prerequisites without duplicating `run-downstream` task tables, and reflect derived wave status (`pending`, `in_progress`, `completed`/`archived`) from linked changes.

## Project record and federation

Path: `00-project-status/projects/<project-key>.md`. Extends base metadata with required `repository` (confirmed identity or `null`) and optional `memory` object with exact keys `graph`, `digest`, `revision` (string or `null`).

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

- **PROHIBITED:** Supply a federation pointer when `repository` identity is unknown, traverse outside root, implicitly clone, or write to external projects. Resolve remote references through an authorized checkout or connector. `project-memory` owns technical memory.

### Local project link reconciliation

- Keep the canonical project record and local `.local-memory.toml` links as separate artifacts. The project record stores confirmed repository identity or `null`; local caches store machine-specific checkout paths.
- During project registration, inspect the canonical project record and both local cache directions by the same `project:<id>`. When the checkout path is known and authorized, link it via `local-memory` `link` per the [cache contract](../../local-memory/references/cache.md).
- If the project record exists but the local link is missing, ask whether to create the local link and explain the risk that project-context lookup, memory recording, or future sync may fail or report errors while it is absent.
- If the local link exists but the project record is missing, ask whether to create the canonical record and explain the risk that the local mapping alone is invisible to Business Memory federation and may cause memory recording or sync errors.
- If IDs or paths disagree, ask whether to repair the mismatched side; never overwrite either side silently.
- A missing Git remote does not block a local path link. Use the user-confirmed `project:<id>` and checkout path; keep `repository: null` until repository identity is verified.
- A failed or declined local link does not block an authorized canonical project record write. Report the mismatch as `linked`, `not_authorized`, or `blocked` with the reason and risk. Do not report project registration as fully linked.
- Never store machine-specific absolute checkout paths in the canonical project record. Do not start `sync` as part of registration.
