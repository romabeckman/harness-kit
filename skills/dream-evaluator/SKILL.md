---
name: dream-evaluator
description: Independently evaluate a named Project Dreaming hypothesis against a separate task and submit verified guidance to Project Memory. Invoke explicitly with the owning project and hypothesis ID.
---

# Dream Evaluator

Orchestrate an independent evaluation of one named hypothesis revision in a session separate from the proposing episode. An explicit request is required and normally comes from the project operator, TDD orchestrator, or autonomous Memory phase. The owning project and hypothesis ID are required. A distinct external task is **optional**: when none is supplied, Dream Evaluator generates a self-contained Verification & Validation Plan according to the hypothesis `kind`. The requester may also identify a distinct task, an existing evaluation to resume, or a triage referral for an existing hypothesis.

Follow Stages 1–7 in order for a new evaluation (branching by evaluation mode in Stages 2–7), then report in Stage 9. Stage 8 is only for review of counterevidence to published guidance. Resume and withdrawal paths enter at the stage indicated below. The [hypothesis and state contracts](../project-dreaming/references/CONTRACTS.md) and [paired evaluation protocol](../project-dreaming/references/PAIRED-EVALUATION.md) govern the records and comparison; do not substitute this overview for those contracts.

## Boundaries that apply throughout

- Project Dreaming owns proposals, origins, and revisions. Dream Evaluator owns evaluation attempts, decisions, and publication or withdrawal receipts on the hypothesis record. Project Memory owns canonical feature edits.
- Preserve other origins, revisions, and attempts. Before each mutation or state transition, recheck the revision and on-disk contents; reconcile concurrent changes by ID and use the contract's atomic update and move rules.
- Keep reserved checks and raw results outside both implementation sessions. Never publish an unevaluated or inconclusive revision. Use project-relative paths in records, evidence, handoffs, and reports; never persist machine-specific absolute paths.
- If a required input, independent session, matched starting snapshot, or applicable task is unavailable, report the missing item and the next action or trigger. Do not invent evidence or a decision.

## Stage 1 — Resolve the hypothesis and choose the path

1. Resolve the ID in the owning project's `docs/harness-history/learning/{active,archived}/` records, following aliases to the canonical record. Verify the project, feature owner, revision, current requirements, origin evidence, prediction, refutation, `kind` (default `red-guidance` if omitted, or infer `memory-rule` / `feature-evolution` / `qa-scenario` when evidence shows a cross-cutting invariant, missing capability, or runtime/E2E/packaging check), and `tags`.
2. Reconcile against canonical Project Memory (`docs/adr/**`, `docs/.digest.md`, and the owning `docs/feature/**`): check whether the hypothesis rule or invariant is already codified there.
3. Inspect the current state and decision history. Check for a pending withdrawal that still applies before taking the status-based path:
   - Pending withdrawal: resume Stage 8 from the persisted handoff in `## Outcome`, including when the canonical orientation has already been removed.
   - `candidate`: select the Evaluation Mode (`Mode A: Paired Evaluation` for `red-guidance`, `Mode B: Invariant & Memory Verification` for `memory-rule` or already-codified rules, `Mode C: Feature Evolution Assessment` for `feature-evolution`, `Mode D: Runtime / E2E / Packaging Verification` for `qa-scenario`) and continue to Stage 2.
   - `in_evaluation`: resume the frozen attempt by ID at its next unfinished stage. Record an interrupted or incomparable attempt as such before starting another.
   - `validated`: retry publication/codification at Stage 7, using the existing validated revision and handoff; do not rerun the evaluation solely to retry publication.
   - Terminal revision (`published`, `codified`, `promoted_to_feature`, `qa_promoted`, `refuted`, `obsolete`): report the recorded outcome unless the operator supplies a new revision or credible counterevidence. For counterevidence to a published revision, follow Stage 8.
4. Resolve any interrupted or superseded transition under the state contract before proceeding. Do not overwrite a prior attempt or its frozen revision.

**Exit:** the canonical ID, revision, state, and next stage are identified, or the missing input and action are reported.

## Stage 2 — Build a Verification & Validation Plan (task-independent)

Always produce a concrete **Verification & Validation Plan** before opening results, using the selected Evaluation Mode:

- **Mode A (`red-guidance` — Paired Evaluation):**
  1. If an operator-supplied task is distinct from the origin and applicable, use it. Otherwise, **synthesize a self-contained evaluator-derived verification task** (or fault-injection micro-task) scoped to the owning feature that directly exercises `applies_when`, `prediction`, and `refutation` in isolated copies.
  2. Identify a shared starting snapshot, applicable requirements, at least one in-scope case, and one boundary (`skip_when`) case. Check shared instructions and examples for advice equivalent to the candidate.
  3. Choose the primary acceptance check and any process gain that may confirm the prediction when first-pass results tie.
- **Mode B (`memory-rule` — Invariant & Memory Verification):**
  1. Plan a 3-part verification without requiring an external task or paired TDD arms: (a) **Memory check** in `docs/adr/**`, `docs/.digest.md`, and owning `docs/feature/**`; (b) **Codebase & sibling audit** checking whether existing paths enforce the invariant or have unguarded gaps; (c) **Test verification** running the cited and sibling test suites.
- **Mode C (`feature-evolution` — Capability Gap & Proposal Assessment):**
  1. Plan a gap assessment without paired TDD arms: (a) verify against `docs/business/intent.md`, owning `docs/feature/**`, and code that the capability/safeguard is genuinely absent (e.g., missing brute-force rate limiting); (b) classify impact and `tags` (e.g., `[security, authentication]`); (c) define the **Validation plan** that will verify the capability once implemented.
  2. Note: if during Mode A planning the evaluator discovers the hypothesis actually requires an unbuilt capability rather than a test-selection rule, switch to Mode C and record the reason.
- **Mode D (`qa-scenario` — Runtime / E2E / Packaging Verification):**
  1. Plan a runtime/E2E/packaging verification without requiring an external ticket or paired TDD arms: (a) identify the target profile (`api`, `browser`, `cli`, `mcp`, `packaging`, or `e2e`) and verify whether existing E2E or `hrns qa` plans already cover it; (b) specify runtime prerequisites (build, server/target readiness, isolated temp dir or clean tarball install); (c) define positive and negative runtime assertions that source-level unit tests cannot establish.

If independent verification prerequisites (e.g., accessible source project or runnable checks) are unavailable, leave the candidate pending and report the missing prerequisite and next trigger.

**Exit:** the Verification & Validation Plan, mode, controls, starting snapshot, and criteria are selected without consulting evaluation results.

## Stage 3 — Freeze and record the attempt

1. Before opening results, assign an evaluation ID and record the frozen revision and immutable snapshot or digest, exact condition, action, exception, prediction, refutation, success criteria, and opaque task-set ID.
2. Record the planned matched setup, including requirements or specification revision, mode, model, effort, and budget. Keep concrete task prompts, starting fixtures, and reserved checks protected as specified by the paired protocol.
3. Recheck the hypothesis revision, persist the freeze in the evaluation attempt, and mark it `in_evaluation` before launching either arm. Preserve the freeze when later adding results.
4. Re-read the saved attempt and canonical state before dispatch. Confirm the frozen revision/digest, primary check, process-gain criterion (or its absence), original refutation and tie handling are mutually consistent and the state is `in_evaluation`. Resolve contradictions before launch. If an arm has already started with an invalid setup, preserve the attempt as interrupted or incomparable and prepare a new attempt under the state contract.

**Exit:** the frozen attempt is recorded and the revision is `in_evaluation`.

## Stage 4 — Execute the Verification & Validation Plan

- **For Mode B (`memory-rule`), Mode C (`feature-evolution`), and Mode D (`qa-scenario`):** Execute the frozen Verification & Validation Plan directly in an isolated read/check pass, isolated runtime copy, or sandboxed `hrns qa` / E2E run, keeping `docs/harness-history/` out of any canonical edits. Record the inspected code/doc locators, sibling audit findings, and observed command/runtime output, then proceed to Stage 5/6.
- **For Mode A (`red-guidance` — Paired TDD sessions):**

1. Create isolated project copies and fresh sessions for baseline and variant. Match code, starting snapshot, acceptance criteria, specifications, TDD mode, model, effort, and budget. Do not share working files or conversation history.
2. Insert the candidate as the only added orientation in the variant's routed feature guidance. Leave the baseline's feature and normal TDD path unchanged. Keep the candidate out of the canonical feature. Exclude learning records and evaluator materials that would reveal the candidate to baseline or reserved checks to either arm.
3. If a criterion depends on detecting a known failure in RED, run the reserved starting check in a separate copy before either arm starts. Verify setup reaches the target assertion and fails for the expected reason. Fix or replace an invalid case before launch; if the case is still useful for other criteria, mark its target-failure comparison unavailable.
   Before dispatch, also check every reserved assertion against an acceptance criterion and exercise the harness against its supported runtime interfaces, including browser globals when using a simulated browser. Remove unsupported expectations and resolve setup errors before opening arm results. If a check requires repair after results are opened, preserve its original output and repair rationale, apply the same repair to both first artifacts, and identify which comparison criteria remain supported. A repaired replay alone cannot establish predeclared early detection.
4. Delegate the same task to both TDD sessions. Explicitly identify each session as a paired evaluation arm without disclosing its assignment. Give both the same stop instruction: after final validation, return the first submission, observed RED evidence and validation result, then end before post-task Dreaming, Memory or evaluator delegation. When collecting costs, measure each arm from session start through first submission and record available preparation, reconciliation, and verification costs separately.
5. Discard a pair if unrelated inputs differ, the baseline sees the candidate, or either arm sees reserved checks. Record the reason and follow the interrupted or incomparable attempt rules rather than treating the pair as evidence.

**Exit:** each usable case has two comparable first submissions and RED evidence, or the attempt records why a comparison is unavailable.

## Stage 5 — Independently verify the submissions and controls

1. Have a verifier independent of both implementations run the same checks against their first submitted artifacts before rework. Check actual test selection, RED commands and output, final behavior, and whether the candidate was applied within its scope.
2. Verify the in-scope and boundary controls. Check for duplicate tests, lost coverage, and equivalent existing coverage. Compare interactive and autonomous RED paths when applicable, keeping the mode fixed within each pair.
3. Credit detection of a known failure only when the reserved starting check reproduced that failure and the arm's recorded RED reached that specific assertion on the verified snapshot. Record post-delivery replays separately as test-sensitivity evidence.
4. Record per-case baseline and variant outcomes, guidance decisions, test and execution locators, control results, verifier identities, comparison gaps, and available measurements. A historical TDD run alone cannot establish the paired comparison.

**Exit:** the first submissions, controls, and evidence gaps have independently verified results or are explicitly unknown.

## Stage 6 — Decide and persist the outcome

1. Compare verified results to the frozen prediction, refutation, and decision criteria. Aggregate first-pass approvals, early detections, and boundary misuse by arm; handle optional cost measurements as specified in the paired protocol.
2. Apply the decision rules:
   - **Validated (`red-guidance` or `memory-rule`):**
     - For `red-guidance`: at least one applicable task distinct from the origin (operator-supplied or evaluator-derived) demonstrates the predicted gain, controls pass, and evidence supports the proposed scope. A tied primary result requires a predeclared and observed process gain.
     - For `memory-rule`: the codebase/sibling audit and test execution confirm the invariant holds (or identify a concrete rule to codify in `docs/adr/**` / `graph.knowledge`). If the rule is **already codified** in canonical Project Memory with matching verified code/test locators, record the `codified_in` locators and transition directly to `codified` in Stage 7.
   - **Promoted to Feature (`feature-evolution`):** gap verification confirms the capability/safeguard is absent and requires a new feature or scope change; proceed to Stage 7 to persist the Feature Evolution Proposal and archive as `promoted_to_feature`.
   - **QA Promoted (`qa-scenario`):** runtime/E2E/packaging execution confirms the scenario checks a real boundary not covered by unit tests (or uncovers a packaging/runtime defect); proceed to Stage 7 to persist the reusable QA scenario and archive as `qa_promoted`.
   - **Refuted:** an in-scope counterexample or the frozen refutation condition is verified. Archive the revision with the counterexample and rationale.
   - **Inconclusive:** required evidence is missing or incomparable. Record the gap and follow the state contract's retry or archive rule; identify a specific next trigger when another attempt can resolve it.
3. Recheck the revision and persist the sanitized evidence summary and decision on the frozen attempt. Preserve prior attempts and their results. Proceed to Stage 7 for `validated`, `codified`, `promoted_to_feature`, or `qa_promoted`; otherwise report under Stage 9.

**Exit:** the decision, supporting locators, controls, gaps, and any next trigger are recorded.

## Stage 7 — Publish, codify, or promote outcome

1. **Already-codified `memory-rule` (`codified`):** Verify the `codified_in` locators resolve in `docs/adr/**`, `docs/.digest.md`, or `docs/feature/**`, record them in frontmatter and `## Outcome`, and atomically move the hypothesis to `docs/harness-history/learning/archived/<id>.md` with `status: codified`.
2. **Feature evolution (`promoted_to_feature`):** Write the structured Feature Evolution Proposal (including `tags`, gap evidence, and validation plan) to `docs/harness-history/learning/proposals/<id>.md` under the [proposal contract](../project-dreaming/references/CONTRACTS.md#feature-evolution-proposal), record its path in `## Outcome`, and atomically move the hypothesis to `docs/harness-history/learning/archived/<id>.md` with `status: promoted_to_feature`.
3. **QA scenario (`qa_promoted`):** Write the reusable QA scenario specification to `docs/harness-history/learning/qa-scenarios/<id>.md` under the [QA scenario contract](../project-dreaming/references/CONTRACTS.md#qa-scenario-artifact-qa-scenario) (or record the verified E2E test locator), record its path in `## Outcome`, and atomically move the hypothesis to `docs/harness-history/learning/archived/<id>.md` with `status: qa_promoted`.
4. **New `red-guidance` (`publish`) or uncodified `memory-rule` (`codify_rule`):**
   - Recheck the decision history and revision. Discard superseded requests; when retrying a pending transition, use its original handoff and ID.
   - Prepare and persist the scoped [publication handoff](../project-dreaming/references/CONTRACTS.md#project-memory-handoff), including checkable evaluation evidence accessible outside harness history. Record its locator and pending retry condition in `## Outcome` before dispatch. On resume, load the recorded handoff and check canonical state before dispatch. Keep reserved raw materials with the evaluator.
   - Invoke [Project Memory](../project-memory/SKILL.md) in the owning project. It grounds the evidence, checks the expected revision, and owns the canonical ADR/feature edit.
   - Check the receipt and resolve the destination through the graph. For `publish`, require exactly one matching ID and deep equality with the handoff's complete orientation object; for `codify_rule`, verify the rule/claim and locators appear in the target ADR or feature `graph.knowledge`. Check affected prose for contradictions before archiving as `published` (or `codified`).
   - On conflict, unresolved evidence, or interruption, preserve `validated` and record the publication retry trigger. Do not claim publication from a receipt alone.

**Exit:** publication, codification, or feature promotion is verified and archived, or remains pending with a reason and retry trigger.

## Stage 8 — Review counterevidence and withdraw published guidance

1. For a new withdrawal, verify the changed requirement or contradiction against accessible sources and identify the published ID and revision affected. For a pending withdrawal, resolve the original handoff and check canonical state before dispatch.
2. Persist a new withdrawal handoff and its locator and retry condition in `## Outcome` before dispatch. Supply Project Memory with the expected published revision, reason, and directly inspectable counterevidence through the same handoff contract. Reuse the original payload on resume.
3. Check the receipt and independently verify canonical removal through the feature route. Record the reason and verified receipt. If the operation conflicts or is interrupted, preserve the pending withdrawal and its retry trigger.
4. A replacement requires a newly evaluated revision before publication.

**Exit:** withdrawal is verified and recorded, remains pending with a reason and trigger, or the counterevidence is insufficient to request it.

## Stage 9 — Report

Report the owning project, canonical hypothesis ID and revision, evaluation ID when available, decision and supporting locators, publication or withdrawal outcome, and any pending action or trigger. Distinguish an unevaluated pending candidate from an inconclusive completed attempt, and a validated revision awaiting publication from verified `published` guidance. Use project-relative paths throughout.
