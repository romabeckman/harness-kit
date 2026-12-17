# Project Dreaming contracts

## Hypothesis record

Use one UTF-8 Markdown file per hypothesis under `docs/harness-history/learning/active/<id>.md` or `archived/<id>.md` in the owning project. The project identifier and feature node ID qualify each ID across a workspace. Record project paths relative to the orchestration workspace (use `.` for its root), or use a configured project tag or stable identifier when a relative path cannot identify the project. Never persist or report an absolute path, including drive letters, home directories, UNC paths, or machine-specific prefixes, in any field, quoted evidence, command, error, receipt, handoff, or evaluation artifact. Resolve paths internally as needed; use project-relative paths for files within the owning project and workspace-relative paths for cross-project references. Choose a stable lowercase kebab-case ID unique within that project. Keep the ID across revisions and moves. Keep evidence paths project-relative and pair each with a specific test title, heading, range, or execution locator. For a session-only source give the session ID and event locator. Include a revision, digest, or run ID when available.

```yaml
---
schema_version: 1
id: statement-export-page-boundary
revision: 1
status: candidate
kind: red-guidance
tags: [pagination, export]
origin_type: first-pass-gap
target_destination: "feature:statement_export#RED-guidance"
feature_node_id: "feature:statement_export"
phase: before-red
applies_when: "A task changes ordering in a paginated statement export."
proposed_action: "Test an entry tied on the primary sort key across a page boundary."
skip_when: "The export is unpaginated or already checks the same boundary."
prediction: "The selected test catches a lost or repeated row before review."
refutation: "The baseline catches the same failure or the extra test duplicates equivalent coverage."
review_trigger: "Next task changing pagination or the statement export ordering."
---
```

Optional classification fields (keep all required `schema_version: 1` fields above for compatibility; legacy records without `kind` default to `red-guidance`):

- `kind`: `red-guidance` (test-selection/ordering heuristic for `## RED guidance`), `memory-rule` (architectural invariant, testing standard, or bug-derived rule targeting `docs/adr/*.md`, `docs/.digest.md`, or `graph.knowledge`), `feature-evolution` (missing capability, security safeguard, or cross-cutting enhancement requiring a new feature or scope change), or `qa-scenario` (runtime, E2E, browser, CLI, Docker, or installed-package verification that source-level unit tests cannot catch).
- `tags`: list of lowercase kebab-case domain/quality tags (e.g., `[security, authentication]`, `[encoding, parser, bug-fix]`, `[resilience]`).
- `origin_type`: `bug-fix`, `review-finding`, `first-pass-gap`, or `risk-analysis`.
- `target_destination`: canonical target identifier, e.g., `feature:<slug>#RED-guidance`, `adr:architecture`, `adr:security`, `adr:tests`, or `backlog:new-feature`.
- `codified_in`: list of `{path, locator}` objects populated when the invariant is already recorded or published in canonical Project Memory.

Use these three headings:

- `## Origin evidence` contains one entry per stable locator with the source task/episode ID, source path or session ID, locator, snapshot/run when available, and what it supports. Give at least one verifiable origin for a candidate.
- `## Evaluations` contains one `### <evaluation-id>` per attempt. Before results, record hypothesis revision, freeze date and immutable snapshot identifier/digest, frozen condition, action, exception, prediction, refutation and decision rule, and the opaque evaluation task-set ID. After verification, fill in baseline and variant results for each case, distinct task IDs, mode, comparison settings, verifier identities/checks, locators and decision rationale. Keep the original freeze visible. Update a repeated evaluation ID in place only for the same revision, frozen contract, and case set. Conflicting results require reconciliation or a separate attempt.
- `## Outcome` contains terminal disposition, reason, date and destination when applicable. For publication or withdrawal include the feature path/node, stable orientation ID, affected revision and verified receipt. For a validated revision awaiting publication record the retry trigger. For pending withdrawal record the expected published revision and retry trigger until verified. An alias contains its own original ID and a pointer to the canonical record.

Each origin identifies the owning project, episode or session, verifiable locator, and observed fact. Reading a test title and contents supports what it checks; a claim that it detected a regression additionally needs the corresponding run result. Label unknown effects as predictions, never observed outcomes. `review_trigger` may be an observable future condition; a selected task ID is optional until evaluation. One verifiable episode and a specific falsifiable test decision are sufficient to create a candidate. A new origin for an equivalent decision updates its existing ID, while a repeated origin is a no-op.

When a hypothesis is triaged, use an optional `## Triage` section. Append the review date, revision, observed trigger or source locator, disposition, and next action or trigger. A triage entry records an operational decision to retain, refer, or wait. Evaluation decisions and handoff receipts remain in their respective sections.

Increment `revision` for changes to conditions, action, exception, prediction, or refutation. Preserve evaluated snapshots and outcomes under their original revision. Reopen the same ID in `active/` when revising an archived decision, preserving its prior disposition in the record.

Use this record for each paired attempt. Complete the freeze before the evaluator reports results. Omit optional measurement fields and the cost column when no measurements are available, or mark them `unknown`.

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
| <distinct task> | <outcome and locator> | <outcome, decision and locator> | <result> | <check locator and, when applicable, starting snapshot, target failure and reproduction result or gap> | <value, unit and source for each arm, or unknown> |

- Aggregate approvals, early detections and boundary misuse: <by arm over comparable cases>
- Cost by arm (optional): <available execution, Dreaming preparation and reconciliation, total, and cost per verified first-pass approval>
- Independent verification overhead (optional): <value and unit or unknown>
- Decision and rationale: <validated, refuted or inconclusive and supporting evidence>
- Next trigger: <concrete condition when the attempt remains open>
```

## States and reconciliation

| State | Queue and decision |
|---|---|
| `candidate` | Active with source and an observable condition for a future evaluation; no scheduled task is required. |
| `in_evaluation` | Active with frozen revision and a selected evaluation. Inconclusive attempts need a new trigger to stay active. |
| `validated` | Active until the canonical publication is confirmed. |
| `published` | Archived with the verified publication link and evaluation. |
| `codified` | Archived after verifying the rule/invariant is already recorded in canonical Project Memory (`docs/adr/**`, `docs/.digest.md`, or `docs/feature/**`) and supported by codebase/test evidence; record `codified_in` locators in frontmatter and `## Outcome`. |
| `promoted_to_feature` | Archived after verifying a capability/safeguard gap that cannot be solved by test selection or a doc rule alone; linked to a persisted feature-evolution proposal under `docs/harness-history/learning/proposals/<id>.md`. |
| `qa_promoted` | Archived after verifying a runtime, E2E, or packaging check and persisting a reusable QA scenario under `docs/harness-history/learning/qa-scenarios/<id>.md` (or linking a verified E2E test) for `qa-orchestrator` / `hrns qa`. |
| `refuted` | Archived with counterexample and rationale. |
| `obsolete`, `inconclusive` | Close when the contract/backlog changes or evaluation has ended without useful evidence and a next trigger. Archive when evaluated, published, or externally referenced. Preserve verifiable origins with a recorded disposition if retained. |
| `duplicate` | Merge distinct evidence into the canonical record first. Remove the redundant record only after verifying absence of references. Otherwise archive the ID with a pointer. |

An unsupported draft can be deleted after checking absence of evidence, evaluations, inbound references, and a task against which it can be tested. If these checks are incomplete, retain it with the unresolved check as a trigger.

Age or absence of a ticket alone never justifies deleting a verifiable origin. Archive refuted or obsolete decisions with their reasons and evidence. Reconcile duplicates by decision, condition, and exception before removing or aliasing a record.

Before editing verify the read revision and file contents against disk. On concurrent edits reload and reconcile by stable ID, merging only compatible evidence. Use atomic file replacement and an atomic same-project move between queues. If both locations already contain the same ID after an interrupted edit, reconcile evidence and confirmed disposition before removing a redundant copy. Preserve the record until publication or withdrawal is independently verified. Idempotent re-entry must neither duplicate a rule nor renumber an existing result.

## Analysis receipt

Return one JSON object per owning project and feature. `episode_id` identifies the terminal episode or, for direct TDD, the session identifier supplied by the caller. `inspected_episode_ids` lists the attempts actually inspected in chronological order. `project` identifies the owning project, `feature` its feature node or supplied feature identifier, and `evidence_refs` identifies inspected sources and locators. Never attribute an origin to an attempt that did not supply it.

```json
{
  "episode_id": "ep-pass",
  "project": "recovery",
  "feature": "feature:recovery",
  "inspected_episode_ids": ["ep-retry", "ep-pass"],
  "status": "recorded",
  "hypotheses": [
    {"id": "persisted-recovery-new-instance", "disposition": "created", "origin_episode_ids": ["ep-retry"]}
  ],
  "evidence_refs": ["src/recovery.test.ts#retains identity after restart"]
}
```

- `recorded`: require at least one hypothesis with a stable ID, `created`, `updated`, or `already_linked` disposition, and the relevant origin episode IDs. Check each record in `active/` or `archived/` under the owning project, verify its feature and origin links, and only then report success. Partial writes remain available for reconciliation on retry; do not claim the whole receipt is complete while any record is missing or unverifiable.
- `no_hypothesis`: require a specific non-empty `reason` and non-empty `evidence_refs` describing what was inspected. A source supporting only an already-published decision with no new evidence is one possible reason. Do not create a candidate for this result.
- `incomplete`: require a non-empty `reason`, the blocked `step`, and the `required_input` or action needed to resume. An unreadable required source, unresolved ownership, invalid receipt, missing claimed record, or agent failure keeps the affected scope pending. Preserve partial records and reconcile their IDs on retry.

The caller persists the receipt only after verifying the claimed records; a terminal receipt may cover a chain only when it identifies the inspected attempts. The caller owns episode storage. Resolve hypothesis records under the owning project. Distinct projects require separate receipts and ownership checks, even for identical paths. Guard chain traversal against cycles, broken links, and cross-feature or cross-project attribution; unresolved links or required sources make the affected scope incomplete.

During transition, callers may accept legacy `recorded` with `hypothesis_id` as a one-element list after verifying the file and origin. When a legacy caller explicitly requires this field and a reported hypothesis links its requested episode, include `hypothesis_id` alongside the full list. A legacy `no_hypothesis` without a reason does not establish why the queue is empty. `processed: true` without a receipt means historical outcome unknown, not `no_hypothesis`. Targeted reanalysis by project and episode preserves existing IDs and origins. New evidence reopens only the affected scope and updates an equivalent decision instead of duplicating it.

Summaries distinguish projects and episodes analyzed, verified candidates created, existing candidates updated, `no_hypothesis`, and pending analyses with per-episode reasons. Report a workspace with no eligible episodes separately. Generation counts describe the flow; evaluation outcomes and verified RED gains assess quality.

## Published orientation

The owning feature can have one top-level `## RED guidance` section. It contains a JSON array in a `json` fence. This is a procedure for test selection. Existing requirements and specs govern behavior. TDD reads only this portion of the selected feature's prose for orientation. Absence or an empty array means there is no guidance.

```json
[
  {
    "id": "statement-export-page-boundary",
    "revision": 1,
    "applies_when": "The task changes ordering in a paginated statement export.",
    "action": "Test an entry tied on the primary sort key across a page boundary.",
    "skip_when": "The export is unpaginated or already checks the same boundary.",
    "sources": [
      {
        "path": "tests/statement_export.test.ts",
        "locator": "preserves tied rows when advancing the statement cursor",
        "snapshot": "commit-or-digest"
      }
    ]
  }
]
```

Illustrative values above require independent verification before publication. Keep a stable ID and positive integer revision. At least one source must resolve inside the project. Use exact text as the locator and an optional historical snapshot. Recheck current source meaning and scope whenever applying the rule. A changed source can still support the rule after inspection. A missing, contradictory, or unverifiable source results in skipped guidance and a review locator.

## Project Memory handoff

Deliver a JSON object inline or in a temporary file outside harness history, with this structure:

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

Use an orientation object for publish. For `withdraw`, omit `orientation`, send the revision being withdrawn and expect that same canonical revision, and give the reason and directly inspectable counterevidence. For `codify_rule` (a validated `memory-rule` not yet in canonical Project Memory), set `destination` to `docs/adr/<DOC>.md` or `docs/feature/<DOC>.md`, omit `orientation`, and include `rule_summary` (`applies_when`, `statement`, `section`, `tags`) plus `evidence` so Project Memory can ground and record it under its ADR/ontology rules. For replacement, retain the ID and use the previous canonical revision as the expected revision. The evidence summary must provide checkable support directly. It may cite the ID of an independent evaluation for correlation. Keep raw reserved materials with Dream Evaluator. Project Dreaming owns candidate proposals, revisions and origins. Dream Evaluator owns the evaluation, outcome and publication receipt in the same record. Project Memory receives the scoped handoff and stays outside harness history. A factual correction is handled by Project Memory's normal claim and evidence workflow.

## Feature evolution proposal

When Dream Evaluator (or triage) determines a `feature-evolution` hypothesis requires a new capability or scope change (e.g., brute-force login protection under `security`), write a proposal under `docs/harness-history/learning/proposals/<id>.md` in the owning project (never directly into `docs/feature/`, which owns implemented behavior):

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

Include these sections: `## Problem and risk`, `## Proposed capability`, `## Gap verification` (project-relative code/doc locators confirming the safeguard is absent), and `## Validation plan` (concrete acceptance and test criteria to verify the capability once implemented). Archive the source hypothesis as `promoted_to_feature` with the proposal's project-relative path in `## Outcome`.

## QA scenario artifact (`qa-scenario`)

When Dream Evaluator validates a `qa-scenario` hypothesis (runtime, E2E, browser, CLI, Docker, or installed-package behavior), persist a reusable scenario specification under `docs/harness-history/learning/qa-scenarios/<id>.md` (ready for `qa-orchestrator` / `hrns qa run`) or link the verified E2E test locator:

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

Include `## Target and prerequisites`, `## Scenario steps (Given / When / Then)`, and `## Verified runtime evidence`. Archive the source hypothesis as `qa_promoted` with the scenario's project-relative path in `## Outcome`.

Before dispatch, Dream Evaluator atomically saves the exact JSON object under `docs/harness-history/learning/handoffs/<id>/r<revision>-<operation>.json` in the owning project. Record that relative locator, operation, expected revision and next retry condition in `## Outcome` before calling Project Memory. Use the same file for identical re-entry. Reconcile differing content against the recorded decision before proceeding, and preserve any superseded request as history. Keep the referenced verification evidence reachable across sessions outside harness history and `docs/product/`. Send Project Memory a copy of the JSON inline or via a temporary file.

On resume, resolve the pending operation by ID and revision, check the decision history for supersession, load the original payload, and verify the canonical state. Replaying a matching already-completed operation can recover its receipt. If a legacy pending operation has no saved handoff, recover the original from its verified artifacts. Leave the operation pending with the missing artifact identified when the original cannot be recovered. Preserve the confirmed receipt and handoff locator in the archived record.

Project Memory returns a receipt with the operation, destination, feature node, ID, revision, result (`written`, `already_current`, or `conflict`), and the checks performed. A successful receipt requires that the canonical result meets the [20,000-character file limit](../../project-memory/SKILL.md#total-context-budget). A conflict or unresolved evidence keeps the operation pending. A retry uses the original handoff and ID for the current pending transition. Check the decision history before sending a retry and discard any superseded request, including a publish superseded by withdrawal. A canonical entry with equal revision and different content is a conflict.

## TDD use

The optional `orientation_use` array in a trace or structured TDD output uses this object shape:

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

Decisions are `applied`, `covered`, `skipped`, and `needs_refinement`. Use `project` to identify the owning project when the decision could be ambiguous across projects. Omit `test_ref` if there is no scenario or test to reference. An absent array means unknown. An observed empty array means the lookup found no guidance in scope. Keep actual test outcomes in execution evidence referenced by the associated trace step, or in the direct session with its command and observed result.
