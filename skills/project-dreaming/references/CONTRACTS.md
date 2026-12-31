# Project Dreaming contracts

Read only the sections needed for your step:
- **Project Dreaming:** `Hypothesis record`, `States and reconciliation`, `Analysis receipt`
- **Dream Evaluator:** `Hypothesis record`, `States and reconciliation`, plus your Mode's output section (`Project Memory handoff`, `Feature evolution proposal`, or `QA scenario artifact`)
- **TDD / Project Memory:** `Published orientation`, `Project Memory handoff`, `TDD use`

## Hypothesis record

Store one UTF-8 file per hypothesis in `docs/harness-history/learning/active/<id>.md` or `archived/<id>.md` in the owning project.

- **ID & Path Rules:** Lowercase kebab-case `id` unique within the project; preserve across revisions/moves. Use project-relative paths within the owning project, workspace-relative paths across projects (`.` for root), or a project tag. **Never** persist or report machine-specific absolute paths (drive letters, home/UNC paths) in any field, command, error, receipt, handoff, or evaluation artifact.
- **Evidence Rules:** Pair each source with a specific locator (test title, heading, range, execution locator, or session ID + event locator) and revision/digest/run ID when available. Reading test code proves what it checks; claiming regression detection requires an execution result. Label unverified effects as predictions, never observed outcomes. `review_trigger` may be a future condition; task ID is optional until evaluation. 1 verifiable episode + falsifiable decision suffice; new origin updates existing ID, repeated origin is a no-op.

```yaml
---
schema_version: 1
id: statement-export-page-boundary
revision: 1
status: candidate
kind: red-guidance # red-guidance | memory-rule | feature-evolution | qa-scenario (legacy omits -> red-guidance)
tags: [pagination, export]
origin_type: first-pass-gap # bug-fix | review-finding | first-pass-gap | risk-analysis
target_destination: "feature:statement_export#RED-guidance"
feature_node_id: "feature:statement_export"
phase: before-red
applies_when: "A task changes ordering in a paginated statement export."
proposed_action: "Test an entry tied on the primary sort key across a page boundary."
skip_when: "The export is unpaginated or already checks the same boundary."
prediction: "The selected test catches a lost or repeated row before review."
refutation: "The baseline catches the same failure or the extra test duplicates equivalent coverage."
review_trigger: "Next task changing pagination or the statement export ordering."
# codified_in: [{path: "docs/adr/ARCHITECTURE.md", locator: "..."}] # set when codified in Project Memory
---
```

Required headings (plus optional `## Triage` appending review date, revision, trigger/source, operational disposition to retain/refer/wait, and next action):
- `## Origin evidence`: one entry per stable locator (episode/task ID, path or session ID, locator, snapshot/run, what it supports).
- `## Evaluations`: one `### <evaluation-id>` per attempt. Freeze revision, date, snapshot/digest, condition, action, exception, prediction, refutation, decision rule, and opaque task-set ID before results; add verified outcomes, mode, verifier IDs/checks, locators, and rationale afterward. Update same ID in place only for identical revision/contract/case set; conflicts require reconciliation or a new attempt.
- `## Outcome`: terminal disposition, reason, date, destination; publication/withdrawal node, ID, revision, receipt; or pending retry trigger / expected published revision; alias keeps original ID + canonical pointer.

Increment `revision` when changing condition, action, exception, prediction, or refutation; keep prior frozen snapshots/outcomes under old revision; reopen same ID in `active/` when revising an archived decision, preserving its prior disposition.

Paired evaluation attempt template (omit optional cost fields/column if unavailable, or mark `unknown`):

```markdown
### <evaluation-id>

- Revision and freeze: <revision>, <date>, <digest or immutable snapshot>
- Frozen condition, action and exception: <exact text or snapshot locator>
- Frozen prediction, refutation and success criterion: <exact text or snapshot locator>
- Origin task and reserved task set: <origin ID>, <opaque set ID>
- Matched setup: <start snapshot>, <criteria/spec revision>, <mode>, <model>, <effort>, <budget>
- Cost measurement (optional): <common unit and capture method chosen before launch>
- Verified by: <independent verifier identity and check locators>

| Case ID | Baseline first delivery and RED | Variant first delivery and RED | Control result | Verifier evidence | Baseline and variant execution cost (optional) |
| --- | --- | --- | --- | --- | --- |
| <distinct task> | <outcome and locator> | <outcome, decision and locator> | <result> | <check locator, snapshot, target failure reproduction or gap> | <value, unit, source or unknown> |

- Aggregate approvals, early detections and boundary misuse: <by arm over comparable cases>
- Cost by arm (optional): <execution, Dreaming prep/reconciliation, total, cost per verified first-pass approval>
- Independent verification overhead (optional): <value and unit or unknown>
- Decision and rationale: <validated, refuted or inconclusive and supporting evidence>
- Next trigger: <concrete condition when attempt remains open>
```

## States and reconciliation

| State | Queue and rule |
|---|---|
| `candidate` | Active; has source and observable trigger; no scheduled ticket required. |
| `in_evaluation` | Active; frozen revision + selected evaluation. Inconclusive needs a new trigger to stay active. |
| `validated` | Active until canonical publication/codification is confirmed. |
| `published` | Archived with verified `## RED guidance` link and evaluation. |
| `codified` | Archived; rule verified in `docs/adr/**`, `docs/.digest.md`, or `docs/feature/**` + code/test evidence; `codified_in` recorded. |
| `promoted_to_feature` | Archived; capability/safeguard gap persisted in `docs/harness-history/learning/proposals/<id>.md`. |
| `qa_promoted` | Archived; runtime/E2E/packaging check persisted in `docs/harness-history/learning/qa-scenarios/<id>.md` (or linked E2E test). |
| `refuted` | Archived with in-scope counterexample and rationale. |
| `obsolete`, `inconclusive` | Close when contract/backlog changes or evaluation yields no useful evidence and no trigger; archive if evaluated, published, or externally referenced; keep verifiable origins if retained. |
| `duplicate` | Merge distinct evidence into canonical record first; delete only after confirming zero references, else archive with alias pointer. |

- **Retention, Purge & Concurrency:** `archived/` is a **review-stage buffer**, not permanent storage. Never delete a verifiable origin in `active/` due to age or missing ticket. During release review / triage, after verifying the destination memory/artifact exists and no handoff/withdrawal is pending, **delete** graduated `archived/<id>.md` records (`published`, `codified`, `promoted_to_feature`, `qa_promoted`), `obsolete`/`duplicate` records with zero inbound refs, and `refuted` records after review confirmation. Delete an unsupported draft only after confirming zero evidence, evaluations, inbound refs, and testable tasks (else retain with check as trigger). Before editing, verify revision and disk state; reload/reconcile concurrent edits by stable ID (merging only compatible evidence); use atomic writes and same-project moves; reconcile dual copies from interrupted edits before removing redundancy; keep record until publication/withdrawal is independently verified; re-entry must be idempotent.

## Analysis receipt

Return one JSON per owning project and feature (`episode_id` = terminal episode or caller session ID; `inspected_episode_ids` = attempts inspected chronologically; never cross-attribute origins):

```json
{
  "episode_id": "ep-pass",
  "project": "recovery",
  "feature": "feature:recovery",
  "inspected_episode_ids": ["ep-retry", "ep-pass"],
  "status": "recorded",
  "hypotheses": [
    {"id": "persisted-recovery-new-instance", "disposition": "created", "kind": "red-guidance", "tags": ["recovery"], "origin_episode_ids": ["ep-retry"]}
  ],
  "evidence_refs": ["src/recovery.test.ts#retains identity after restart"]
}
```

- `recorded`: >=1 hypothesis with stable ID, `disposition` (`created` | `updated` | `already_linked`), optional `kind`/`tags`, and `origin_episode_ids`. Verify each record in `{active,archived}/`, feature link, and origins before reporting. Partial writes stay reconcilable; never report complete while any record is unverifiable.
- `no_hypothesis`: non-empty `reason` and `evidence_refs`; create no candidate (e.g., source only supports already-published rule).
- `incomplete`: non-empty `reason`, blocked `step`, and `required_input`/action; preserve partial records for retry. Use `incomplete` only when owning project/feature or required inspectable sources/locators are missing or unreadable. Missing historical session, task, attempt, or immutable run IDs do **not** require `incomplete` when a resolvable project-relative test path and exact locator exist: set `episode_id` to `null` (or the caller session ID when present), keep `inspected_episode_ids` to verified IDs only (`[]` if none), analyze written test-selection decisions normally, and mark regression-detection outcomes `unknown` unless bound to a specific execution result.
- **Callers & Legacy:** Caller persists receipt only after verifying records; separate projects require separate receipts/ownership checks; guard chains against cycles, broken links, and cross-project/feature attribution. Legacy callers may accept `recorded` with `hypothesis_id` alongside the list; `no_hypothesis` without reason or `processed: true` without receipt = historical outcome unknown. Targeted reanalysis preserves existing IDs/origins and reopens only the affected scope (updating equivalent decisions rather than duplicating). Summaries distinguish analyzed episodes, created/updated candidates, `no_hypothesis`, pending reasons, and empty workspaces.

## Published orientation

Owning feature may have one top-level `## RED guidance` section containing a `json` fence array (absent/empty = no guidance). TDD reads only this portion for test-selection orientation; specs govern behavior.

```json
[
  {
    "id": "statement-export-page-boundary",
    "revision": 1,
    "applies_when": "The task changes ordering in a paginated statement export.",
    "action": "Test an entry tied on the primary sort key across a page boundary.",
    "skip_when": "The export is unpaginated or already checks the same boundary.",
    "sources": [
      {"path": "tests/statement_export.test.ts", "locator": "preserves tied rows when advancing the statement cursor", "snapshot": "commit-or-digest"}
    ]
  }
]
```

Keep stable ID, positive integer revision, >=1 resolvable project source with exact-text locator (optional snapshot). Recheck current source meaning/scope when applying; missing/contradictory/unverifiable source -> skip guidance and log review locator.

## Project Memory handoff

Deliver JSON inline or via temp file outside harness history:

```json
{
  "operation": "publish",
  "feature_node_id": "feature:statement_export",
  "destination": "docs/feature/STATEMENT_EXPORT.md",
  "hypothesis_id": "statement-export-page-boundary",
  "revision": 1,
  "expected_published_revision": null,
  "orientation": {
    "id": "statement-export-page-boundary",
    "revision": 1,
    "applies_when": "The task changes ordering in a paginated statement export.",
    "action": "Test an entry tied on the primary sort key across a page boundary.",
    "skip_when": "The export is unpaginated or already checks the same boundary.",
    "sources": [
      {"path": "tests/statement_export.test.ts", "locator": "preserves tied rows when advancing the statement cursor"}
    ]
  },
  "evidence": {
    "evaluation_id": "distinct-attempt-id",
    "result": "verified summary of the two arms, controls, and rationale",
    "sources": [
      {"path": "project-relative evidence accessible to Project Memory", "locator": "exact text"}
    ]
  }
}
```

- **Operations:** `publish` uses `orientation` (replacement retains ID and sets `expected_published_revision` to prior canonical revision). `withdraw` omits `orientation`, sets `revision` == `expected_published_revision`, and supplies reason + inspectable counterevidence. `codify_rule` (uncodified `memory-rule`) sets `destination` to `docs/adr/<DOC>.md` or `docs/feature/<DOC>.md`, omits `orientation`, and supplies `rule_summary` (`applies_when`, `statement`, `section`, `tags`) + `evidence`. Factual corrections use Project Memory's normal claim workflow.
- **Dispatch & Resume:** Keep raw reserved materials with Dream Evaluator and cited evidence outside harness history and `docs/product/`. Before dispatch, atomically save exact JSON to `docs/harness-history/learning/handoffs/<id>/r<revision>-<operation>.json` and record its locator, operation, expected revision, and retry condition in `## Outcome`. Reuse same file on identical re-entry; reconcile differing content and preserve superseded requests. On resume, resolve by ID/revision, check supersession, load original payload (or recover legacy from verified artifacts, else stay pending), and verify canonical state; replaying an already-completed match can recover its receipt. **In-flight only:** once `published`, `codified`, or `withdrawn` is verified and the receipt summary is recorded in `archived/<id>.md`, delete the completed handoff JSON (and empty `<id>/` dir) so `handoffs/` holds only pending work.
- **Receipt:** Project Memory returns `operation`, `destination`, `feature_node_id`, `hypothesis_id`, `revision`, `result` (`written` | `already_current` | `conflict`), and `checks` (must meet the [20,000-character file limit](../../project-memory/SKILL.md#total-context-budget)). Conflict (including equal revision with different content) or unresolved evidence stays pending; check supersession before retry.

## Feature evolution proposal

For `feature-evolution` requiring a new capability/scope change, write `docs/harness-history/learning/proposals/<id>.md` (never directly in `docs/feature/`):

```yaml
---
id: <hypothesis-id>
source_hypothesis_id: <hypothesis-id>
revision: <revision>
status: proposed
tags: [security, authentication]
affected_features: ["feature:login"]
recommended_next_skill: pbb-design
---
```

Sections: `## Problem and risk`, `## Proposed capability`, `## Gap verification` (project-relative locators proving absence), `## Validation plan` (acceptance/test criteria). Statuses: `proposed` (surfaced at `run-upstream` / `pbb-design` intake) | `accepted` | `rejected` | `implemented` | `superseded` (reaped by `project-dreaming` triage). Archive hypothesis as `promoted_to_feature` with proposal path in `## Outcome`.

## QA scenario artifact

For `qa-scenario` (runtime, E2E, browser, CLI, Docker, packaging), write `docs/harness-history/learning/qa-scenarios/<id>.md` (ready for `qa-orchestrator` / `hrns qa run`) or link verified E2E test locator:

```yaml
---
id: <hypothesis-id>
source_hypothesis_id: <hypothesis-id>
revision: <revision>
status: ready
profile: cli # api | browser | cli | mcp | packaging | e2e
tags: [packaging, smoke]
affected_features: ["feature:sdk_package"]
---
```

Sections: `## Target and prerequisites`, `## Scenario steps (Given / When / Then)`, `## Verified runtime evidence`. Statuses: `ready` (consumed by `qa-orchestrator` during `INTAKE` / `SCENARIO_DESIGN` for matching scope/profile) | `executed` | `superseded`. Archive hypothesis as `qa_promoted` with scenario path in `## Outcome`.

## TDD use

Optional `orientation_use` array in traces or structured TDD output:

```json
{
  "orientation_id": "statement-export-page-boundary",
  "revision": 1,
  "feature": "feature:statement_export",
  "project": "statements",
  "decision": "applied",
  "reason": "Added a tied sort key at the existing scenario's page boundary.",
  "test_ref": "scenario ID and/or project-relative test path with locator"
}
```

Decisions: `applied` | `covered` | `skipped` | `needs_refinement`. Include `project` if cross-project ambiguous; omit `test_ref` if none. Absent array = unknown; empty array = lookup found no guidance. Keep actual test command/outcomes in trace/session execution evidence.
