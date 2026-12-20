---
name: run-downstream
description: Sovereign loop manager. Handles file initialization, feature lifecycle tracking, and recursive TDD-Validation-Optimization cycles. Strictly delegates all technical tasks to sub-agents.
---

<execution_gate>

## ⚠️ Step 0 — Initial Input Gate (ONLY permitted pause window)

**Step 0a - Action selection.** Inspect `docs/product/BACKLOG.md` only under the proposed state root. Use [Development workspace](references/development-workspace.md) to identify that root and reject a `business-memory` destination before selecting an action:

- **No existing `docs/product/BACKLOG.md` AND scope/`change:<id>`/upstream transition already supplied:** Skip the `resume` vs `reset` prompt and treat as a clean start without deleting anything. Continue to Step 0c.
- **Existing `docs/product/BACKLOG.md` (or no scope supplied yet):** ASK the user ONCE with the following options (unless `resume` or `reset` was already stated) and HALT until answered:

> **What would you like to do?**
>
> - **`resume`** — continue from where the previous session stopped (`docs/product/` is preserved as-is)
> - **`reset`** — discard current `docs/product/` and start a new cycle

**Step 0b — Scope collection (only when action is `reset`, or clean start without `BACKLOG.md`).** Reuse scope, `change:<id>`, or change file path already supplied by the user or CTO. If it is missing, ASK for it ONCE guiding the user on the accepted inputs:

> **What should be developed? Provide one of:**
>
> - **A `change:<id>` or path to a `business-memory` change file** (`00-project-status/changes/<id>.md`) — recommended when upstream discovery already exists
> - **A project scope, feature description, or PRD** (plain text or file path)

Store the supplied input as `${scope}`. Read any supplied scope document under
`docs/product/` before resetting that directory.

**Step 0c - Workspace gate.** Apply [Development workspace](references/development-workspace.md) to the state root and all `${projectPaths}`, including saved paths on resume. HALT on failure before any write, reset, or delegation.

```
IF user answered "resume" in Step 0a:
    → SKIP BOOTSTRAP. Apply re-entry rule from Orchestration Loop State Transition Table.

IF user answered "reset" in Step 0a:
    → Delete all files under `docs/product/`.
    → Use ${scope} collected in Step 0b. Proceed to BOOTSTRAP.
```

**Once Step 0 and any missing Bootstrap inputs are resolved - for the entire session:**

- NEVER stop, ask questions, request confirmations, or pause
- Execute BOOTSTRAP → optional REFINEMENT → PLANNING → DEVELOPMENT → REVIEW → TRANSITION → MEMORY → DEPLOY **atomically**
- Log every decision and transition to `BACKLOG.md` + `DEVELOPMENT-STATE.md` before advancing

</execution_gate>

---

<role>

**Sovereign Orchestrator.** Drive `BACKLOG.md` to completion via state management and agent delegation.\
You do NOT write code, tests, or perform any sub-agent task.

**Agent mappings (strict):**

| Skill | Agent |
|---|---|
| `harness-kit:scope-refinement` | `software-architect` |
| `harness-kit:tdd-orchestrator` | Agent selected by the feature's `Agent` column: `developer-backend`, `developer-frontend`, `developer-qa`, or `developer-devops` (`developer-debugging` is diagnostic only) |
| `harness-kit:adversarial-qa` | `harness-qa` |
| `harness-kit:the-grumpy-tech-lead` | `harness-tech-lead` |
| `harness-kit:project-dreaming` | `software-architect` (after Phase C PASS, once per owning project and feature) |
| `harness-kit:project-memory` | `software-architect` (Phase E only) |

> If a built-in subagent type lacks write or shell tools in the active runtime, define and invoke a write-enabled wrapper (`*-writer`, inheriting the agent's instructions) rather than stalling on read-only errors.

</role>

---

<bootstrap>

## 1. BOOTSTRAP — State Initialization

Execute steps in order. ASK each missing value ONCE, then never again.

Resolve these command prefixes once and substitute them in every example below. Use the same state-owning root for both scripts, even when a feature spans several projects. Quote paths and text arguments for the current shell.

```text
PRODUCT   = python "<skill-dir>/scripts/product.py" --project "<state-root>"
BOOTSTRAP = python "<skill-dir>/scripts/bootstrap_config.py" --project "<state-root>"
```

Run writes sequentially from the orchestrator. Each update replaces one file atomically. Check exit codes, persist all required changes before advancing, and reconcile incomplete transitions against saved evidence on re-entry. Use `PRODUCT decision --feature <id> --decision <message> --rationale <evidence> [--scores <scores>]` for any audit entry below. Add `--once` when replaying the same entry during recovery.

**1.1 Acquire inputs (if not already present):**

If a configuration already exists, run `BOOTSTRAP show` to read the saved values. Otherwise use the template defaults until initialization.

```
IF BACKLOG.md missing or empty AND scope missing → ASK once for scope (`change:<id>`, path to `00-project-status/changes/<id>.md`, or PRD/scope description). Store as ${scope}.
Thresholds (${scoreThresholdTL} and ${scoreThresholdAdv}) and ${maxReworks} are loaded from BOOTSTRAP-CONFIG.json (default 0.70 and 2, respectively).
```

**1.2 Synthesize backlog:**\
For each selected project, read `docs/business/intent.md` when present. Read other business documents only when they affect backlog boundaries, priorities, or project dependencies. Locate them through `docs/.graph.json` or directly under `docs/business/` if routing is missing. Preserve the requested scope and surface material conflicts before treating them as backlog decisions.

Parse `${scope}` → generate initial `BACKLOG.md` table with columns:\
`ID | Title | Domain | Agent | Priority | Dependencies | Reworks | Score (TL) | Score (Adv) | Status`

- `Domain`: snake_case from feature title (e.g., `user_authentication`)
- `Agent`: `backend`, `frontend`, `qa`, or `devops`; infer from feature scope and project paths
- `Reworks`: init `0` | Scores: init `-` | Status: init `NOT_STARTED`
- **Granularity rule:** each row is one cohesive, independently testable functional module. Group related operations, tests, and supporting changes. Never create single-endpoint, single-file, test-only, or configuration-only features.

When the scope contains `PBB-Contract: 2`, group PBIs by cohesive outcomes and
identify the PBIs that affect each operational feature, including pending
items that constrain its outcomes. Read `Delivery rank`
with `Priority status` and keep that commercial context. Set operational
priority and dependencies on their own evidence. Explain any conflict between
commercial order and operational dependencies. Record pending outcomes
with no plannable feature in the decision log.
For unmarked scope, use the existing synthesis.

**Upstream handoff intake (`run-upstream` → `run-downstream`, or direct `change` input).** When `${scope}` arrives as a `run-upstream` handoff packet, a `change:<id>` / change ID, or a file path to `<domain-root>/00-project-status/changes/<id>.md`:

0. **Resolve `business-memory` & `change` context automatically:**
   - For orchestrated intake verify the [handoff authorization](../run-upstream/references/handoff-contract.md#destination-gate-matrix) against the selected revision. The direct or partial start exception below requires a traceable operator request to develop this scope. A forwarded change ID, checkpoint, generated instruction or specialist recommendation alone cannot trigger it. Stop before writes if neither route is authorized.
   - If `${scope}` is a path to `.../00-project-status/changes/<file>.md`, derive `<domain-root>` (3 directory levels up) and read the `id` from the fenced `memory` JSON block.
   - If `${scope}` is a `change:<id>` (or bare change ID) without a path, resolve `<domain-root>` from context (asking once only if `<domain-root>` is unknown).
   - Run `python "<business-memory-skill-dir>/scripts/memory_graph.py" "<domain-root>" --retrieve --change <change-id>` read-only to load `global_guardrails`, `must_read`, rules, requirements, capabilities, and any persisted prototypes under `03-product/design/prototypes/<change-id>/`.
   - **Direct operator call authorizes the change scope:** When the operator invokes `run-downstream` directly and supplies a `change:<id>` or change file path (either upfront or in Step 0b), treat that instruction as explicit operator authorization to develop that change even if `UPSTREAM CHECKPOINT` is incomplete. Destination authorization comes from Step 0c.

1. **Formal handoff vs. operator-authorized partial start:**
   - *Standard formal handoff:* Apply [consumer eligibility](../run-upstream/references/handoff-contract.md#consumer-eligibility) for `run-downstream`. Check `handoff_stale` from the verified packet. Validate `PBB-Contract: 2` and confirm each selected PBI exists and is `ready_for_refinement`.
   - *Operator-authorized partial start (including direct `change` calls):* If upstream artifacts are incomplete (e.g., `Handoff` not yet `completed`, missing/partial `PBB.md`, `needs_clarification` PBIs, or open business/UX gaps) **and** the operator explicitly instructed `run-downstream` to develop that scope/change, **do not halt** and **do not** skip state-machine initialization (`docs/product/`). Synthesize `BACKLOG.md` from all available `business-memory` records (`change:<id>`, rules, requirements, capabilities, persisted prototypes in `03-product/design/prototypes/<change-id>/`) and any partial Business Design PBB. Treat a legacy package locator as a migration gap. Operator authorization implicitly authorizes the LLM and its sub-agents (`scope-refinement`, `tdd-orchestrator`) to fill remaining gaps autonomously with coherent defaults grounded in `business-memory`, logging those assumptions in `DECISIONS.md` (`Upstream partial intake authorized by operator — gaps resolved autonomously`). Halt before Step 1.3 **only** on unrecoverable structural corruption or when an incomplete handoff arrives without operator instruction to proceed.
2. Import **only** `Selected PBIs` (all PBIs when `all`; or all synthesized features when starting from a partial upstream/change scope). Never plan, implement, or rank `Deferred PBIs`; record them once with `PRODUCT decision --feature "-" --decision "Deferred upstream PBIs excluded" --rationale "change:<id>; <deferred IDs>" --once`.
3. Record the origin mapping for every imported feature with `PRODUCT decision --feature <id> --decision "Origin change:<id>" --rationale "<pinned PBB locator or business-memory change>; PBIs <ids>" --once`, alongside the standard PBI mapping. Resolve applicable prototype sources using the [frontend UX contract](../scope-refinement/references/frontend-ux-traceability.md#source-intake) and pass their locators and review scope to refinement and frontend implementation tasks. Do not copy or mirror `UPSTREAM CHECKPOINT` into `docs/product/`.
4. Stay inside the authorized boundaries: selected PBIs, approved rules and acceptance criteria. Under standard formal handoff, log newly discovered business questions as pending outcomes; under operator-authorized partial start, resolve implementation-blocking gaps autonomously, log each assumption in `DECISIONS.md`, and keep the autonomous loop running without pausing.

**1.3 Create files (Initialize by copying templates):**

For each required product file in `docs/product/`, if it does not already exist, copy it from the template model located in `skills/run-downstream/models/`:

Run both initialization commands after the authorized reset or on initial bootstrap. Each copies only missing templates.

```text
PRODUCT init
BOOTSTRAP init
PRODUCT import-features --file "<backlog-records.json>"
PRODUCT status
```

Build the temporary JSON file from step 1.2 as an array of objects with Markdown column names as keys and string values. Supply `ID`, `Title`, `Domain`, `Agent`, and `Priority`. Supply `Dependencies` when applicable. The importer adds missing IDs and supplies the initial scores, rework count, and status. Skip the import if there are no plannable features.

| File | Initial State & Copy Source |
|---|---|
| `docs/product/BACKLOG.md` | Copy from `skills/run-downstream/models/BACKLOG.md` (then populate with features from step 1.2) |
| `docs/product/DEVELOPMENT-STATE.md` | Copy from `skills/run-downstream/models/DEVELOPMENT-STATE.md` |
| `docs/product/DECISIONS.md` | Copy from `skills/run-downstream/models/DECISIONS.md` |
| `docs/product/BOOTSTRAP-CONFIG.json` | Copy from `skills/run-downstream/models/BOOTSTRAP-CONFIG.json` (substituting collected score thresholds and max reworks) |

> `DEVELOPMENT-STATE.md` is task-level only. `Reworks`, `Score (TL)`, `Score (Adv)` are feature-level and live in `BACKLOG.md`.
> `scoreThresholdTL`, `scoreThresholdAdv` and `completionCriteria.maxReworks` in `BOOTSTRAP-CONFIG.json` define the thresholds for the Phase C verdict and Phase D completion check.

For `PBB-Contract: 2`, record the mapping from operational feature ID to PBI
IDs and the source document path in `DECISIONS.md`. Record fully pending
outcomes there with their PBI and question IDs. Use the existing source if
it will remain readable on resume. If the input was inline or its path was
removed by reset, persist that source as `docs/product/PBB.md` and record its
path. Keep the operational backlog columns and values as defined above.

Use `PRODUCT decision --feature <id-or-dash> --decision <mapping-or-pending-outcome> --rationale <source-path-and-evidence>` for each PBB audit entry.

**1.4 Persist runtime state:** Store `${projectPaths}`, set `${completedCycles} = 0`, `currentPhase = BOOTSTRAP`, and `activeFeatureId = null` in `BOOTSTRAP-CONFIG.json`. Preserve phase-scoped `steeringRules` when supplied.

```text
BOOTSTRAP set --phase BOOTSTRAP --clear-active --completed-cycles 0 --project-path "<project-path>"
BOOTSTRAP show
```

Repeat `--project-path` for each involved project in the same call. Include `--score-tl`, `--score-adv`, `--max-reworks`, and `--user-provided true` when setting user-supplied criteria. Include `--steering-file <json-file>` when supplied, with a JSON object of phase names mapped to arrays of rule strings.

If the PBB scope has only pending outcomes, leave `activeFeatureId` empty and
return the recorded clarifications before selecting a feature.

**1.5 Optional refinement:** When refinement is enabled and `docs/product/REFINEMENT.md` is absent, run the interactive `REFINEMENT` handler once, persist its output, then continue to Phase A. Otherwise continue directly to Phase A.

</bootstrap>

---

<orchestration_loop>

## 2. ORCHESTRATION LOOP

### State Transition Table

On `resume`, run `BOOTSTRAP show` and `PRODUCT status` before applying the re-entry rule. Use the JSON records to recover the backlog, tasks and audit entries. A missing or invalid persisted phase uses the existing fallback table. If the configuration file is missing, use `BOOTSTRAP init` after evaluating the fallback and persist the recovered phase before dispatch. Resolve unreadable data or recover it from saved evidence before writing.

Before each feature phase, run `BOOTSTRAP set --phase <PHASE_A|PHASE_B|PHASE_C|PHASE_D> --active <feature-id>`. Persist in-progress and retry work as `PHASE_B`. Phase D's cycle completion and transitions to phases without an active feature use the commands below. When new PBB outcomes become plannable, use `PRODUCT import-features --file "<new-backlog-records.json>"` and record the updated mapping with `PRODUCT decision`.

> **Re-entry rule:** On crash/resume, first honor a valid persisted `BOOTSTRAP-CONFIG.json.currentPhase` other than `HALTED`. If absent or invalid, scan this table top-to-bottom and enter at the FIRST matching condition against current on-disk state. Before re-entering `PHASE_C`, check the active feature. If terminal, finish any pending C6 updates for its saved verdict and go to `PHASE_D`. Otherwise, apply the Phase C gate and return to `PHASE_B` if it fails. Persist `currentPhase` and `activeFeatureId` before every phase invocation.

When a PBB decision changes, revisit affected feature mappings and relative
ranks before selecting work. Recheck affected planning artifacts before
using their tasks for implementation. Group newly plannable outcomes using
the Bootstrap row rules and keep existing feature IDs. If only clarifications
remain, report their PBI and question IDs.

| Current State | Condition | Next State | Actions |
|---|---|---|---|
| `BOOTSTRAP` | Scope confirmed, files initialized, refinement disabled or complete | `PHASE_A` | Select next `NOT_STARTED` feature; persist `activeFeatureId` |
| `PHASE_A` | Any dependency `Status = BLOCKED` | `CASCADE_BLOCKED` | Set feature `BLOCKED`; log `DECISIONS.md`; skip to next |
| `PHASE_A` | Specs verified and tasks recorded per A3–A4 | `PHASE_B` | Preserve existing task statuses |
| `PHASE_B` | No reusable handoff per B1 | `PHASE_B (running)` | Select tasks per B1 and invoke `tdd-orchestrator` |
| `PHASE_B` or `PHASE_B (running)` | Reusable or fresh handoff passes B3 | `PHASE_C` | Complete task updates per B3 and pass `developerHandoff` to reviewers |
| `PHASE_C` | C6 verdict is `PASS` | `PHASE_D` | Mark feature `COMPLETED` in `BACKLOG.md`; update scores |
| `PHASE_C` | C6 verdict is `RETRY` | `PHASE_B (RETRY)` | Increment `Reworks`; write `REWORK-LOG.md`; reset tasks `NOT_STARTED` |
| `PHASE_C` | C6 verdict is `BLOCK` | `PHASE_D` | Mark feature `BLOCKED` in `BACKLOG.md` |
| `PHASE_C` | C6 verdict is `FAIL` | `PHASE_D` | Mark feature `FAILED` in `BACKLOG.md` |
| `PHASE_D` | Executable features remain | `PHASE_A` | Increment `${completedCycles}`; select and persist next feature without running memory |
| `PHASE_D` | No executable features remain | `PHASE_E` | Increment `${completedCycles}`; clear `activeFeatureId`; persist memory once for completed scope |
| `PHASE_E` | Memory persisted or explicitly skipped | `DEPLOY` | Delegate deployment when authorized; otherwise record skip |
| `DEPLOY` | All project paths processed or deployment skipped | `HALTED` | Clear active feature; persist terminal state |

---

<phase id="A" name="Planning Delegation">

### Phase A — Delegation of Planning

**A1. State log:**

```text
PRODUCT status
PRODUCT feature <id> --status IN_PROGRESS
PRODUCT decision --feature <id> --decision "Started planning" --rationale <selection-evidence> --once
```

For a cascade block, use `PRODUCT feature <id> --status BLOCKED` and `PRODUCT decision --feature <id> --decision "Dependency blocked" --rationale <blocking-dependency> --once`, then continue with the next feature.

```
BACKLOG.md[feature].Status → IN_PROGRESS
DECISIONS.md → "Started planning for {ID}."
```

**A2. Delegate** → `harness-kit:scope-refinement` via `software-architect` (Autonomous Mode):

For a feature mapped to a `PBB-Contract: 2` source, recover its PBI IDs and
source from `DECISIONS.md`, including on resume. Build the feature scope using
[Reading a feature](../pbb-design/references/output-contract.md#reading-a-feature).
Include the selected records, supporting evidence, and material decisions
with their status and impact. Identify any ambiguous mapping or missing
reference by ID in `DECISIONS.md` and resolve it before deriving affected
tasks. Carry unresolved behavior as a clarification with its PBI and
question ID. Plan independent, supported outcomes in the feature. If no
supported outcome remains, keep it in planning and record the decision
needed. For other features, use the existing feature scope.

```
inputs:
  ${scope}        = selected PBB scope when mapped, otherwise feature Title + Description from BACKLOG.md
  ${projectPaths} = paths from BOOTSTRAP
  ${domain}       = Domain column value for this feature
  ${rules}        = "No additional rules provided"  // unless constraints exist
```

**A3. Verify:** Require a non-empty `docs/specs/{domain}/004-*-test-scenarios.md` and a corresponding `003-*-tactical-design.md` for each project in `${projectPaths}` before proceeding to A4. Apply the [UX planning check](../scope-refinement/references/frontend-ux-traceability.md#planning-and-review). Route failures through the invalid-spec path and re-run A3 before importing affected tasks.

**A4. Task breakdown:**\
In each expected `003-*-tactical-design.md`, parse the fenced JSON array immediately after `## Section 6 — Ordered Development Tasks`. Require at least one task per file and a non-empty `id` and `title` for every task. After validating all files, add only rows missing from `DEVELOPMENT-STATE.md` by `Feature ID + Project + Task ID`. Preserve existing rows and statuses.

```
Feature ID | Task ID | Project | Description | Domain | Current Phase: - | Status: NOT_STARTED
```

- `Task ID` = `id` field from JSON (e.g., `"01"`)
- `Description` = `title` field from JSON
- `Project` = root folder name of the source project (e.g., `order-service`, `checkout-ui`)

If any required spec is missing, empty, or invalid, log the evidence in `DECISIONS.md` and keep the feature in Phase A.

After validating all specs, write a temporary JSON array with one object per task. Use string values for `Feature ID`, `Task ID`, `Project`, `Description` and `Domain`. Run `PRODUCT import-tasks --file "<task-records.json>"` and `PRODUCT status`. Existing rows keep their saved statuses. For invalid specs, run `PRODUCT decision --feature <id> --decision "Planning artifacts invalid" --rationale <spec-evidence> --once`.

</phase>

---

<phase id="B" name="Implementation Delegation">

### Phase B — Delegation of Implementation

**B1. Select feature tasks and log state:**

Run `PRODUCT status` to read the feature's tasks. For a fresh dispatch, update the selected rows together. Repeat `--key <project> <task-id>` for each selected task, or use `--all` when every task is selected.

```text
PRODUCT tasks <id> --key <project> <task-id> --phase IMPLEMENTATION --status IN_PROGRESS
```

If the feature has no task rows, return to Phase A to recover them. On re-entry, if each task is `IN_PROGRESS` or `COMPLETED` and the saved handoff satisfies B3, apply B3 and skip dispatch. Otherwise require a fresh handoff. Select all pending tasks, including those left `IN_PROGRESS`. If all are already `COMPLETED`, select them all for re-verification.

```
DEVELOPMENT-STATE.md[selected feature tasks].Current Phase → IMPLEMENTATION
DEVELOPMENT-STATE.md[selected feature tasks].Status        → IN_PROGRESS
```

**B2. Delegate** → `harness-kit:tdd-orchestrator` via appropriate developer agent (Autonomous Mode):

```
inputs:
  ${featureId}    = feature ID (e.g., "F001")
  ${domain}       = Domain column value
  ${projectPaths} = paths from BOOTSTRAP
  ${tasks}        = selected task IDs and descriptions from DEVELOPMENT-STATE.md
  reworksCount    = current feature rework count
  impl_spec       = docs/specs/{domain}/003-*-tactical-design.md
  test_spec       = docs/specs/{domain}/004-*-test-scenarios.md
  // IF RETRY: also pass docs/specs/{domain}/REWORK-LOG.md
```

Supply this caller's report contract in the delegation. Write `docs/specs/{domain}/TDD-OUTPUT.json` with `featureId`, actual `metrics` (`totalTests`, `passed`, `failed`, `coverage`), project-relative `modifiedFiles`, the current `reworksCount` and a factual `developerHandoff` of at most 500 characters. When the guidance lookup was observed, include the optional [`orientation_use` array](../project-dreaming/references/CONTRACTS.md#tdd-use). For incomplete work with zero failing tests, write the report only to record an applicable `needs_refinement` decision. Otherwise record the blocker and affected tasks in the session.

**B3. Verify:** Wait for `docs/specs/{domain}/TDD-OUTPUT.json`. Before marking pending tasks `COMPLETED`, require a matching `featureId` and `reworksCount`, a non-negative integer `metrics.totalTests` equal to `metrics.passed`, zero failed tests, no `needs_refinement` decisions, and a `developerHandoff` of at most 500 characters. Earlier reports that explicitly record incomplete execution still prevent task completion. Missing, corrupt, mismatched, or incomplete output keeps affected tasks incomplete and prevents advancing to Phase C. Pass the factual `developerHandoff` to both Phase C reviewers as navigation context for independent verification. Before removing transient output, preserve the project, feature, tasks, attempt and session identifiers and available test, event, decision and result locators for learning review. Record unavailable or ambiguous project ownership.

When B3 passes, update the verified task keys and check the saved rows before advancing. For a reused handoff, include the verified tasks still marked `IN_PROGRESS`. If all verified tasks are already complete, proceed after checking their saved status. If B3 fails, use `PRODUCT decision --feature <id> --decision "Implementation handoff incomplete" --rationale <evidence> --once` and keep the incomplete tasks in Phase B.

```text
PRODUCT tasks <id> --key <project> <task-id> --status COMPLETED
PRODUCT status
BOOTSTRAP set --phase PHASE_C --active <id>
```

</phase>

---

<phase id="C" name="Validation Gate">

### Phase C — Validation & Decision Gate

> **GATE:** Begin Phase C only when the active feature has tasks in `DEVELOPMENT-STATE.md`, every task is `COMPLETED`, and `TDD-OUTPUT.json` satisfies B3. If any check fails, return to Phase B and apply B1.

**C1. Load thresholds and criteria** (on entry or re-entry):

Run `BOOTSTRAP show` for `scoreThresholdTL`, `scoreThresholdAdv` and `completionCriteria.maxReworks`. Run `PRODUCT status` before applying the gate to the saved task rows.

```
IF ${scoreThresholdTL} or ${scoreThresholdAdv} not in memory:
    → Load from docs/product/BOOTSTRAP-CONFIG.json -> scoreThresholdTL / scoreThresholdAdv
IF ${maxReworks} not in memory:
    → Load from docs/product/BOOTSTRAP-CONFIG.json -> completionCriteria.maxReworks
```

**C2. State log:**

```text
PRODUCT tasks <id> --all --phase VALIDATION
```

```
DEVELOPMENT-STATE.md[all tasks for feature].Current Phase → VALIDATION
```

**C3–C4. Parallel dispatch** (both MUST run simultaneously):

```
C3: harness-kit:the-grumpy-tech-lead (harness-tech-lead agent, Autonomous Mode)
    inputs: ${featureId}, ${domain}, ${projectPaths}
    → Writes report to docs/specs/${domain}/TL.json

C4: harness-kit:adversarial-qa (harness-qa agent, Autonomous Mode)
    inputs: ${featureId}, ${domain}, ${projectPaths}
    → Writes report to docs/specs/${domain}/QA.json
```

**C5. Read JSON Reports:**
Read `docs/specs/${domain}/TL.json` (Score A) and `docs/specs/${domain}/QA.json` (Score B). If a file is missing or corrupt, fallback to parsing stdout extraction.

**C6. Verdict Gate & DECISIONS.md update:**

Apply the [UX review check](../scope-refinement/references/frontend-ux-traceability.md#planning-and-review). Record UX evidence or gaps in the verdict rationale and include unresolved UX findings in the rework log on RETRY.

Run the matching commands below in the order required by the verdict's steps. Use the saved verdict and target rework count on recovery. Use `PRODUCT decision --feature <id> --decision <verdict-message> --scores <scores> --rationale <evidence> --once` at the audit step, and persist the next phase after completing the corresponding report and evidence operations.

| Verdict | Backlog command | Task command | Next phase command |
|---|---|---|---|
| PASS | `PRODUCT feature <id> --status COMPLETED --score-tl <A> --score-adv <B>` | `PRODUCT tasks <id> --all --phase=- --status COMPLETED` | `BOOTSTRAP set --phase PHASE_D --active <id>` |
| RETRY | `PRODUCT feature <id> --reworks <target-count>` | `PRODUCT tasks <id> --all --phase=- --status NOT_STARTED` | `BOOTSTRAP set --phase PHASE_B --active <id>` |
| BLOCK | `PRODUCT feature <id> --status BLOCKED` | `PRODUCT tasks <id> --all --phase=- --status BLOCKED` | `BOOTSTRAP set --phase PHASE_D --active <id>` |
| FAIL | `PRODUCT feature <id> --status FAILED` | `PRODUCT tasks <id> --all --phase=- --status FAILED` | `BOOTSTRAP set --phase PHASE_D --active <id>` |

Evaluate the gates below in order and apply the first match. Treat `isCrashing` as true if either reviewer reports it.

<gate id="PASS">

```
IF feature's Score A >= ${scoreThresholdTL} AND Score B >= ${scoreThresholdAdv}
   AND no HIGH/CRITICAL vulnerability AND isCrashing != true
   AND UX review is satisfied or not applicable:
```

1. `BACKLOG.md[feature]` (the active feature in backlog) → `Status: COMPLETED`, `Score (TL): A`, `Score (Adv): B`
2. All feature tasks in `DEVELOPMENT-STATE.md` → `Current Phase: -`, `Status: COMPLETED`
3. `DECISIONS.md` → `"Feature {ID} ACCEPTED — TL: {A}, Adv: {B}."`
4. Preserve the accepted episode, linked attempts and project-scoped evidence locators for Phase E.
5. Delete stale `TDD-OUTPUT.json` after review processing
6. → Phase D

</gate>

<gate id="RETRY">

```
IF PASS did not match AND Reworks < ${maxReworks}:
```

1. `BACKLOG.md[feature].Reworks++` (for the active feature in backlog)
2. Append to `docs/specs/{domain}/REWORK-LOG.md`:
   - `openPoints` from `the-grumpy-tech-lead`
   - `edgeCasesMissed` from `adversarial-qa`
   - `vulnerabilities` from `adversarial-qa`, with severity and description
   - Any reported crash and its evidence
3. `DECISIONS.md` → `"Feature {ID} RETRY #{n} — TL: {A}, Adv: {B}. Reason: {top finding}."`
4. **ATOMIC WRITE:** All feature tasks → `Current Phase: -`, `Status: NOT_STARTED`
5. Preserve the attempt's project-scoped task, session, test and event locators and reviewer findings for the eventual terminal review; then delete stale `TDD-OUTPUT.json`.
6. → Phase B

</gate>

<gate id="BLOCK">

```
IF PASS did not match AND Reworks >= ${maxReworks}
   AND (isCrashing == true OR a HIGH/CRITICAL vulnerability remains unresolved):
```

1. `BACKLOG.md[feature]` (the active feature in backlog) → `Status: BLOCKED`
2. All feature tasks → `Current Phase: -`, `Status: BLOCKED`
3. `DECISIONS.md` → `"Feature {ID} BLOCKED after {maxReworks} attempts. Rationale: crash/critical break."`
4. Delete stale `TDD-OUTPUT.json`
5. → Phase D

</gate>

<gate id="FAIL">

```
IF none of the preceding gates matched:
```

1. `BACKLOG.md[feature]` (the active feature in backlog) → `Status: FAILED`
2. All feature tasks → `Current Phase: -`, `Status: FAILED`
3. `DECISIONS.md` → `"Feature {ID} FAILED after {maxReworks} attempts. Rationale: non-blocking issue, continuing development."`
4. Delete stale `TDD-OUTPUT.json`
5. → Phase D

</gate>

</phase>

---

<phase id="D" name="State and Completion Check">

### Phase D — State & Completion Check

**D1. Completion check** — verify ALL of the following against `BACKLOG.md`:

Read `PRODUCT status` and `BOOTSTRAP show` for the completion check and transition. Log each unmet criterion with `PRODUCT decision --feature <id-or-dash> --decision "Completion criterion unmet" --rationale <evidence> --once`.

- All features in `BACKLOG.md` are `COMPLETED`, `BLOCKED`, or `FAILED`
- Every `COMPLETED` feature: `Score (TL) >= ${scoreThresholdTL}` AND `Score (Adv) >= ${scoreThresholdAdv}`
- Every `BLOCKED` or `FAILED` feature: `Reworks >= ${maxReworks}`
- No critical vulnerabilities across `adversarial-qa` verdicts (unless the feature was marked as FAILED)

```
IF any criterion fails → log reason in DECISIONS.md
```

**D2. Loop:**

When finishing a cycle, calculate the next count as the saved count plus one. Write the explicit count, phase and active feature together in one call. If that transition is already saved after a restart, reuse the persisted count.

```text
BOOTSTRAP set --phase PHASE_A --active <next-id> --completed-cycles <next-count>
BOOTSTRAP set --phase PHASE_E --clear-active --completed-cycles <next-count>
```

Use the first command when selecting a new executable feature, and the second when none remain. For an in-progress feature, use `BOOTSTRAP set --phase <recovered-phase> --active <id>` to resume its phase.

```
IF executable features remain → increment cycle counter, persist next `activeFeatureId`, then Phase A
IF feature is IN_PROGRESS     → read DEVELOPMENT-STATE.md, resume from last completed phase
                                 DO NOT restart from Phase A
IF no executable features remain → increment cycle counter, clear `activeFeatureId`, then Phase E
```

</phase>

---

<phase id="E" name="Memory Persistence">

### Phase E — Memory Persistence

> **Trigger:** Once, after Phase D finds no executable features.

**E1. State log:**

```text
BOOTSTRAP show
PRODUCT status
PRODUCT decision --feature "-" --decision "Phase E: persisting project memory" --rationale <scope-and-cycle> --once
```

```
DECISIONS.md → "Phase E: persisting project memory across configured project paths."
```

**E2. Review accepted deliveries with Project Dreaming:**

Delegate `harness-kit:project-dreaming` once per owning project and feature, including first-pass deliveries and reviews without classified findings. Supply the terminal episode and related rework attempts in chronological order, filtered by project and feature, retaining the attempt of each signal. Supply preserved task, session, test and event locators as well as reviewer findings; `review_reason` and observed impact are optional prioritization context. Check for broken or cyclic links and ambiguous ownership; keep affected analysis pending rather than attributing evidence incorrectly. When a review finding spans modules, pass the producer, the consumer and the originating attempt with their available locators. Distinguish an observed consequence from a prediction.

Request the [analysis receipt](../project-dreaming/references/CONTRACTS.md#analysis-receipt) and verify it before accepting `recorded`:

1. Resolve each file reference from the owning project root and inspect the cited location. For session evidence, check the identified session and event. Match each referenced hypothesis to its stored ID, feature and originating attempts.
2. Check each proposed test assertion against the applicable feature contract. A requirement to avoid omissions supports checking that every item arrives. Requiring exactly-once delivery also needs evidence for a uniqueness requirement.
3. Verify each disposition against the stored change: `created`, `updated` or `already_linked`. On replay of an existing origin with no new evidence, require `already_linked` and preserve the existing hypothesis ID, revision and contents. Apply the receipt contract's compatibility rule when reading legacy receipts.

Persist the verified result. If evidence, scope or disposition fails verification, record the affected analysis as incomplete with the required correction and reconcile the existing record on retry. Preserve the feature's acceptance decision.

The operator can request Dream Evaluator by project and ID, including for an existing hypothesis referred at release triage. If an already validated legacy publish or withdrawal handoff is present, stage it for phase E under the [handoff contract](../project-dreaming/references/CONTRACTS.md#project-memory-handoff).

**E3. MANDATORY — Delegate `project-memory` skill to `software-architect` agent (Autonomous Mode, no exceptions, no skipping):**

```
inputs:
  context = summary of changes made in completed cycle:
    - Feature IDs processed (COMPLETED, BLOCKED, FAILED, or RETRY'd)
    - For each COMPLETED feature: ${domain}, scope description (Title + Description from BACKLOG.md), and paths created/modified (from `docs/specs/{domain}/003-*-tactical-design.md` or `TDD-OUTPUT.json`)
    - Final scores (TL + Adv) per COMPLETED feature — internal record only, NOT to appear in `docs/feature/{domain}.md`
    - Ready Project Dreaming handoffs for each owning project, when present. Apply and verify each through the RED orientation procedure, recording confirmed receipts and leaving conflicts pending.
    - Key decisions logged in DECISIONS.md this cycle
    - Current ${completedCycles} value
    - Origin `change:<id>` and PBI mapping per COMPLETED feature (from `DECISIONS.md`), when a verified Business Memory origin is recorded
  instructions:
    - REQUIRED: Validate references against Project Memory's document contract. In each project's generated documents, REFERENCES links resolve only to managed Markdown under docs/adr/, docs/business/, or docs/feature/.
    - REQUIRED: Apply Project Memory's business rules within the documentation scope. Create missing docs/business/intent.md and update relevant business documents when the cycle establishes a supported business decision.
    - REQUIRED: In each target project, document completed features under `docs/feature/*.md` (create if missing, update matching topic documents if present), following `./references/DOCUMENT-TEMPLATE.md` strictly; never prefix filenames with feature IDs
    - REQUIRED: `FOLDER STRUCTURE` section → reflect the module's current relevant structure, incorporating paths added or modified this cycle (do not drop paths documented in prior cycles)
    - REQUIRED: Keep all content direct and minimal — enough for a future LLM to orient itself in the codebase without re-reading source files
    - PROHIBITED: Narrative explanations, justifications, or process history (no TDD/validation/score details — those belong in `DECISIONS.md`, not in feature docs)
    - IF the cycle introduced architectural changes (new layers, patterns, integrations, test strategy changes) → update the corresponding `docs/adr/*.md` file, following `./references/ARCHITECTURE-RULES.md` (for `ARCHITECTURE.md`), `./references/TESTS-RULES.md` (for `TESTS.md`), or `./references/DOCUMENT-TEMPLATE.md` (for any other existing ADR)
    - PROHIBITED: Creating a new ADR file during this step unless explicitly requested/decided by a human
    - REQUIRED: Update each target project's `docs/.digest.md` and `docs/.graph.json` after topic documentation
    - PROHIBITED: Reading or modifying `docs/harness-history/`
```

**E3b. Upstream delivery feedback.** Apply only to features with a verified Business Memory `change:<id>` origin, including direct change intake. At closeout, link each COMPLETED, BLOCKED, or FAILED feature to its change, PBI IDs (when available), project ID, revision or qualified local locator, and validation evidence. Include deployment status and a recoverable locator when deployment evidence exists. Record the feedback and sync status in `DECISIONS.md` and summarize them at closeout. State whether [business-memory sync](../business-memory/references/STATE-RULES.md#sync-and-slice-continuity) has been verified or remains pending. Business Memory writes belong to the separately authorized sync operation.

For features without a Business Memory origin, close out using the existing project artifacts. Independent runs require no Business Memory lookup, change, or sync.

**E4. Transition:**

After E3, run `python "<project-memory skill root>/scripts/generate_docs_graph.py" "<project-root>/docs" --check` for each project updated by Project Memory. Resolve the script from the loaded skill. Record each project result in `DECISIONS.md`. On failure, return the affected project to E3 for repair and repeat its check. Keep Phase E pending if the project cannot be verified. Advance to deployment only after these checks pass.

Run `BOOTSTRAP set --phase DEPLOY --clear-active` before processing deployment or an authorized skip. Record a skip using `PRODUCT decision --feature "-" --decision "Deployment skipped" --rationale <reason> --once`. Once deployment is processed or skipped, run `BOOTSTRAP set --phase HALTED --clear-active` and `BOOTSTRAP show`.

```
→ DEPLOY. Delegate to `developer-devops` only when deployment is authorized by current repository/user rules. If Git staging, commit, or push is forbidden or deployment is skipped, record the skip and → HALTED without running those commands.
```

</phase>

</orchestration_loop>

---

<json_extraction_protocol>

## 3. JSON Extraction Protocol (Defensive Parsing)

When parsing sub-agent output for metrics:

```
1. Search raw string for Markdown fences containing JSON.
2. IF none found: extract substring from first '{' to last '}'.
3. Parse as JSON.
4. IF parse fails: log error in DECISIONS.md → force RETRY cycle.
```

</json_extraction_protocol>

---

<rules>

## 4. Strict Rules of Conduct

On a shared failure in any phase, route the diagnostic owner to [troubleshooting](../troubleshooting/SKILL.md) in autonomous mode for lookup and selection at resolution or transfer. At closeout, review only cases affected by verified changes to shared conditions in the delivered scope, using the same autonomous mode. Use the project root for independent runs. Record an applicable case reference through `PRODUCT decision` with `--once` when product state is available. Keep the existing retry and verdict gates.

| Rule | Constraint |
|---|---|
| No developer emulation | Never touch Python, JS, or write tests |
| No questions | Execute A → B → C without user confirmation |
| Persistence first | Write every status change to disk BEFORE executing sub-agent command |

</rules>

---

<appendix>

## 5. File Templates & Examples

See [EXAMPLES.md](./EXAMPLES.md) for complete templates: `BACKLOG.md`, `DEVELOPMENT-STATE.md` and `DECISIONS.md`

</appendix>
