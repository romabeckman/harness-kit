# Paired evaluation

## Freeze before evaluation

Project Dreaming records the proposed rule, origin, prediction, and refutation. On an explicit invocation, Dream Evaluator freezes that revision and the success criteria in the evaluation attempt before opening any results. Pick the primary acceptance check and any process gain that can confirm the prediction when first-pass results tie. The evaluator selects a different task and owns the held-out cases and raw outputs outside the proposing session and its readable project history. A pilot setup may describe case families openly. Keep the concrete task prompts, starting fixtures, and checks reserved until the freeze.

### Evaluator-derived verification tasks (task-independent mode)

When no external task is supplied for a `red-guidance` hypothesis, Dream Evaluator does **not** leave the candidate idle. Instead, it synthesizes a **Verification & Validation Plan** before freezing the attempt:

1. Derive a minimal, self-contained task or fault-injection scenario scoped to the owning feature that directly exercises `applies_when`, `prediction`, and `refutation` (e.g., adding/modifying a parser or handler in an isolated copy where omitting the target guard reproduces the predicted failure).
2. Include at least one in-scope case and one boundary/exception case (`skip_when`).
3. Freeze the derived task-set ID, prompts, starting snapshot, and reserved assertions before launching baseline and variant arms, applying the exact same isolation, verification, and tie-breaking rules below.

## Run and verify

For each case, start baseline and variant in isolated project copies with matching code, acceptance criteria, specs, model, effort, and budget. Use fresh sessions without shared working files or conversation history. Insert the candidate as the only added orientation in the variant feature document. Leave the baseline's feature and normal TDD path as they were. Before running, check shared instructions and examples for candidate-equivalent advice. Keep the candidate outside the canonical feature during evaluation. Discard pairs that differ in unrelated inputs or that expose the candidate to baseline or the reserved checks to either arm.

If a criterion depends on RED detecting a known failure, the evaluator runs a reserved check before either arm starts, in a separate copy of their shared starting snapshot. Verify that setup succeeds and the check reaches the target assertion and fails for the expected reason. Record the snapshot, observed result, and verification locator in the sanitized summary. If the check stops earlier or cannot reproduce the failure, fix or replace the case before launch. If the case still runs for other criteria, report its target-failure comparison as unavailable.

Cost and time measurement are optional. If collecting either, choose a common unit and capture method before launch. Measure each arm from session start through its first submission. Record available Dreaming preparation, reconciliation, and independent verification measurements separately.

An evaluator independent of both implementations runs the same checks against their first submitted artifacts, before any rework. Check actual test selection, RED command/output, final behavior, and whether the guidance was applied within its scope. Credit detection of a known failure only when the arm's recorded RED on the verified starting snapshot reaches that specific failure. Record post-delivery replays separately as evidence of test sensitivity. Include at least one in-scope case and one boundary case. Track duplicate tests and lost coverage when an existing test should suffice. Compare the interactive and autonomous RED paths as applicable, and hold the mode fixed within each pair.

For a read-only source project, stage both evaluation runs in disposable project roots. A synthetic fixture can verify the evaluation workflow. Publication requires evidence from a comparison that applies to the owning feature.

## Record a decision

The evaluator returns a sanitized summary with the frozen digest/revision, task-set ID, distinct task IDs, paired setup/model/effort/budget and verifier IDs. For each arm and case report first delivery `pass`, `fail`, or `unknown`, detected failures before review, boundary misuse, guidance decision with test references, and verification locators. Include independent verification of the controls and any comparison gaps. When available, report execution measurements with their unit and source.

Aggregate number of cases and verified first-pass approvals, detected failures, and boundary misapplications for each arm. If comparable measurements cover the required inputs, report total cost and cost per verified first-pass approval. Include Dreaming preparation and reconciliation in the variant total. With zero approvals, cost per approval is undefined. Keep any partial measurements and omit unavailable cost fields or mark them `unknown`. Missing measurements leave a predeclared cost criterion inconclusive. Evaluate the other criteria from their own evidence.

Validate a revision only if at least one applicable task distinct from the origin demonstrates the predicted gain, the controls pass, and the evidence supports the stated scope. Tied primary results require a predeclared and observed process gain to validate. If a tie satisfies the frozen refutation condition, archive the hypothesis as refuted with the evidence. Counterexamples within scope refute the hypothesis. Missing or incomparable evidence needed for the decision makes the result inconclusive. Report the next specific trigger if another attempt can resolve the uncertainty.
