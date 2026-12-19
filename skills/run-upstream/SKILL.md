---
name: run-upstream
description: Orchestrates collaborative, incremental upstream discovery inspired by Lean Inception, integrating business-memory, pbb-design, and ui-prototype from problem framing through vision, PBB, MVP sequencing, prototyping, and authorized handoff without parallel state files.
---

# Run Upstream

Orchestrate collaborative, resumable upstream discovery and product framing across sessions, participants, and agents. `run-upstream` coordinates existing specialized skills without replacing them or introducing a second memory store:

- `business-memory` owns the `business-repository` (durable domain knowledge in `01`–`05` and initiative execution state in `00-project-status/changes/<change-id>.md` via `## UPSTREAM CHECKPOINT`).
- `pbb-design` authors the temporary PBB Contract 2 package. `run-upstream` invokes the [Business Memory import](../business-memory/references/CONSOLIDATION-RULES.md#import-a-working-package) to persist it.
- `ui-prototype` and `read-ui-prototype` produce exploratory UI prototypes and visual specifications at the destination defined by [Phase 07](references/phases/07-prototyping.md).

## Architectural invariants

1. **Single source of state.** Persist initiative state exclusively in the canonical `change` record (`00-project-status/changes/<id>.md`) using `## UPSTREAM CHECKPOINT` without adding keys to the v1 `memory` JSON block. **Never** create `docs/upstream/`, `workspaces/upstream/`, `UPSTREAM-STATE.json`, `UPSTREAM.md`, `MVP-CANVAS.md`, or any `run-upstream`-specific state folder or file in the working repository or `business-repository`.
2. **Initiative isolation & shared baseline.** One initiative maps to one stable `change:<id>`. Multiple active changes may run simultaneously on the same domain scope without copying domain files or auto-merging scopes. `change-id` and `pbb-id` are independent identifiers; an initiative may have no PBB, one active PBB, or multiple linked packages with one unambiguous active `PBB ID` in `UPSTREAM CHECKPOINT`.
3. **Authority separation.** Distinguish `hypothesis`, `proposal`, `human-validated decision`, and `effective operational behavior`. Generating a PBB package, UI prototype, or synthesis never approves business rules, promotes change lifecycle automatically, or authorizes implementation.
4. **Scoped index routing only.** Always route `business-repository` reads and impact checks through `skills/business-memory/scripts/memory_graph.py` using the [Business Memory CLI](../business-memory/references/INDEX-RULES.md). Never run indiscriminate recursive directory scans (`rglob`, `ls -R`, `Get-ChildItem -Recurse`) or hand-edit `.graph.json` files.
5. **Cross-session continuity.** Persist upstream deliverables in Business Design. Resolve existing packages and prototypes through the canonical change checkpoint and the [bootstrap procedure](references/phases/00-bootstrap.md#procedure). Record sufficient semantic synthesis to resume business discussion when a package is unavailable.

## Interaction policy

- **Interactive (default).** Ask **one material question at a time** in plain business language adapted to the participant (avoid exposing internal tokens like `PBB-Contract`, `M01`, or `baseline_fingerprint` in prompts while keeping canonical tokens in persisted files). Consult retrieved `business-memory` records and existing PBB `Qxx` decisions first; never repeat answered questions. For each question, present: (a) grounded domain context, (b) recommended answer and rationale, and (c) affected scope/records. Allow the participant to **accept**, **replace**, **defer**, or **mark unknown**, preserving exact human wording alongside the original recommendation.
- **Phase in participant prompts.** Apply the [participant message templates](templates/participant-messages.md) to interactive interview questions, evidence requests, review or approval prompts, and error updates. Include the phase in visible tool prompts. Pass the active phase and interview language to delegated skills and use the same templates when relaying their messages.
- **Interactive turn closure.** End each turn that returns control to the participant with one concrete guiding question. Ask about the highest-impact open decision or blocker for the active phase. When the requested phase or mode is complete, use `## NEXT ACTION` to offer the recommended next step without starting it. Honor explicit requests to pause or end. Omit the question when no meaningful next decision remains. Keep structured handoff packets intact.
- **Offer a broader proposal.** When related flows, rules, or dependencies could materially affect the current decision, offer to outline them in one guiding question. Name what the proposal would cover and why it matters. If accepted, distinguish the current scope, candidate MVP changes, and later options. Acceptance authorizes drafting the proposal only. Obtain a separate decision before changing scope, approving rules, or handing off.
- **Parking lot for off-phase ideas.** When a participant raises a valuable idea outside the active phase or current MVP scope, acknowledge it explicitly and park it in `## CURRENT STATE` (`### Parking Lot`) of the `change` record (never a separate file) so it can be revisited in `04 — Design`, `06 — Sequencing`, or a later wave without derailing the active step.
- **Autonomous (explicit request only).** Run without interactive prompts only when the operator explicitly requests autonomous execution. Record grounded recommendations as provisional (`hypothesis` in `business-memory`, `Provisional model assumption` in PBB) and ungrounded or conflicting items as `unresolved` with an explicit `gap`. Never convert unapproved suggestions into confirmed decisions or authorized handoffs.

## Phases and selective reference loading

Load only the references required for the current mode and active phase:

- Core contracts: [execution modes](references/execution-modes.md), [lifecycle & phase states](references/lifecycle.md), [milestone contract](references/milestone-contract.md), [memory integration](references/memory-integration.md), [concurrency & reconciliation](references/concurrency.md), [handoff contract](references/handoff-contract.md).

| Phase | Milestone | Purpose | Delegated / integrated skills | Phase guide |
| --- | --- | --- | --- | --- |
| `00 — Bootstrap` | `M00` | Resolve repositories, write/sync permissions, active vs. new `change`, scope, mode, baseline, and working artifacts. | `run-upstream` + `business-memory` | [00-bootstrap.md](references/phases/00-bootstrap.md) |
| `01 — Discovery` | `M01` | Frame problem, AS-IS/TO-BE context, evidence, goals, constraints, hypotheses, and expected outcomes. | `run-upstream` + `pbb-design` | [01-discovery.md](references/phases/01-discovery.md) |
| `02 — Vision` | `M02` | Define product/change vision, `Is / Is Not / Does / Does Not` boundaries, objectives, and success criteria. | `run-upstream` + `business-memory` | [02-vision.md](references/phases/02-vision.md) |
| `03 — Personas` | `M03` | Identify actors, current/desired activities, needs, expectations, and relevant journeys. | `pbb-design` | [03-personas.md](references/phases/03-personas.md) |
| `04 — Design` | `M04` | Elaborate functionalities, PBIs, flows, atomic rules, exceptions, dependencies, and acceptance criteria. | `pbb-design` | [04-design.md](references/phases/04-design.md) |
| `05 — Assessment` | `M05` | Evaluate relative business value, relative effort, Business/UX/Technical uncertainties, risks, and feasibility. | `run-upstream` | [05-assessment.md](references/phases/05-assessment.md) |
| `06 — Sequencing` | `M06` | Prioritize backlog, define MVP and roadmap waves, and separate selected vs. deferred PBIs. | `run-upstream` + `business-memory` | [06-sequencing.md](references/phases/06-sequencing.md) |
| `07 — Prototyping` | `M07` | Assess prototype need (or explicit waiver), choose fidelity and behavior separately, generate/read, and review. | `pbb-design` + `ui-prototype` | [07-prototyping.md](references/phases/07-prototyping.md) |
| `08 — Synthesis` | `M08` | Synthesize Lean Inception vision/MVP outcomes, metrics, risks, and assumptions; audit traceability. | `run-upstream` + `business-memory` | [08-synthesis.md](references/phases/08-synthesis.md) |
| `09 — Handoff` | `M09` | Reconcile baseline, verify artifact availability and consumer gates, record selected scope and authorization. | `run-upstream` + target skill | [09-handoff.md](references/phases/09-handoff.md) |

The flow is iterative and non-linear: prototype or review findings may reopen `Discovery`, `Personas`, `Design`, or `Sequencing`. Earlier phases may be omitted when retrieved inputs are sufficient; omitted phases remain `pending` or explicitly justified `skipped`, never `completed`.

For discovery depth or post-delivery evaluation, route through [adaptive discovery](references/discovery.md). Use [semantic ownership](../business-memory/references/DISCOVERY.md) for consolidation and graph routing.

## Facilitation cycle (every phase)

Execute [00-bootstrap.md](references/phases/00-bootstrap.md) first on every session start or resume, then run each selected phase through one facilitation loop:

1. **Retrieve context & baseline.** Run `memory_graph.py --retrieve --change <change-id>` (or `--retrieve --scope <scope>` during bootstrap), recording `baseline_fingerprint` and expected 16-hex `fingerprint`s for the `change` and touched domain records. Apply [read temperature](../business-memory/references/INDEX-RULES.md#read-temperature) before facilitation. When targeting an existing work repository during bootstrap/discovery, also check `docs/harness-history/learning/proposals/*.md` (`status: proposed`) as unapproved candidate inputs to surface for acceptance, deferral, or rejection.
2. **Facilitate decision or artifact.** Drive the active phase one material question at a time, delegating via the [working package procedure](references/phases/00-bootstrap.md#work-on-a-pbb-package) or [Phase 07](references/phases/07-prototyping.md) for a standalone prototype.
3. **Review with participant.** Present proposed outcomes, uncertainties, and impact. Iterate on revisions, or record acceptance, deferral, waiver, or explicit unknown.
4. **Persist phase artifacts.** Apply the [working package import](../business-memory/references/CONSOLIDATION-RULES.md#import-a-working-package) to the exact package produced or revised in the phase before advancing or pausing. Verify standalone prototypes per Phase 07. Record publication status per [concurrency & reconciliation](references/concurrency.md#failure-recovery-playbooks-no-false-shared-checkpoints).
5. **Reconcile shared knowledge.** Run mandatory baseline and overlap checks ([concurrency.md](references/concurrency.md)). If touched domain records drifted, re-evaluate affected phases (`stale`). If parallel changes or baseline rules conflict, record the conflict in the `change`, set `Consolidation: conflict_blocked`, and obtain a human decision instead of overwriting.
6. **Consolidate & checkpoint.** Promote only approved, evidence-backed durable knowledge to canonical `01`–`05` records ([memory-integration.md](references/memory-integration.md)). Always update `## UPSTREAM CHECKPOINT` (incrementing `Checkpoint revision`)—even on pause, conflict, or failed consolidation—and run `memory_graph.py --write --expect <id>=<fingerprint>` followed by `--check`.
7. **Advance, pause, or sync.** Continue to the next requested phase, or stop cleanly and synchronize repositories only within explicit VCS authorization. In read-only sessions, state explicitly that progress was not persisted.

On a shared failure during any phase, use [troubleshooting](../troubleshooting/SKILL.md) for symptom lookup. Pass the current interaction mode. Apply its selection gates at resolution or transfer in the work repository. When an approved decision changes a shared condition, review only the affected cases there. Preserve the canonical change checkpoint even if case persistence fails.

## Stop and pause rules

Halt progression and report current `change-id`, milestone, checkpoint status, and concrete next action whenever:

- `business-repository` root is unknown, inaccessible, or structurally invalid (`--check` fails with unrecoverable corruption).
- Multiple active changes match the requested scope during bootstrap and the participant has not selected whether to resume a specific `change-id` or create a new initiative.
- Required write or VCS synchronization lacks authorization (operate read-only with explicit non-persistence notice until authorized).
- Expected-fingerprint verification (`--expect`) detects concurrent modification (reload, reconcile non-destructively, and present any semantic divergence before retrying).
- Contradictory domain rules/decisions block consolidation or handoff (`Consolidation: conflict_blocked`), or essential working artifacts are `unavailable` / `local_only` before an operation requiring the shared original.
- The participant pauses explicitly, completes the selected execution mode, or reaches `09 — Handoff` awaiting explicit target selection and human authorization.
