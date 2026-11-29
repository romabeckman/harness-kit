# Memory and Dreaming

## Published guidance before RED

In both modes, after routing to the affected feature and loading the applicable requirements, look only for its top-level `## RED guidance` section outside fenced examples. Look in the owning project when a workspace contains several projects. No feature, section, or usable entry means the normal RED proceeds. The [published orientation contract](../../project-dreaming/references/CONTRACTS.md#published-orientation) applies when the section exists. Flag malformed guidance with its document locator and proceed from the applicable specification. The feature document is the source for guidance.

For each entry relevant to the selected tasks, check its condition, exception, current source support, and existing tests. For a supported, in-scope rule, equivalent coverage takes the `covered` branch. Use each entry only for a concrete test decision:

- `applied` — materialize or adjust a test to cover the applicable scenario.
- `covered` — point to equivalent coverage, run it, and reuse it. Check equivalence against the task, including state setup, instance boundary, and assertions where relevant.
- `skipped` — continue with the applicable contract when the exception holds or the source is stale, missing, or contradicted. Record the source locator for later review when support has lapsed.
- `needs_refinement` — a material ambiguity requires a business decision. Follow the selected mode’s refinement instructions.

Follow the usual RED requirement for new behavior and uncovered regressions. Reusing a test requires evidence that it checks the needed behavior. A currently green reused test is evidence of coverage, never a fabricated RED.

Capture the observed decision before acting on it, including when it leads to refinement. Link it to test execution evidence when the test runs.

## Evidence at final validation

When recording a trace, pass the observed guidance decisions and corresponding test evidence to `harness-tracer`. In a direct session without a trace, report the feature, guidance ID and revision, decision, scenario or test locator, and observed command/result so a subsequent Dreaming review can cite them.

## Step 5 — Interactive review and documentation

After Step 4 passes, automatically execute this step without asking the user for permission or confirmation. Delegate the entire interactive Step 5 to a single subagent with access to the owning project directories and the `project-dreaming` and `project-memory` skill instructions. Give it this sequence, the task scope, the session and attempt identifiers, and the available evidence from Step 4. The TDD orchestrator waits for the subagent's report before closing the workflow. If delegation is unavailable or fails, report Step 5 as pending with the reason and the action needed to resume. Preserve the verified engineering outcome from Step 4.

The subagent executes the following sequence in order. The Dreaming review is required even when the first attempt succeeds, there is no classified signal, or no documentation update is needed. New candidates await an explicit request to [Dream Evaluator](../../dream-evaluator/SKILL.md) in a separate session.

1. **Prepare the review scope.** Identify each owning project and feature worked on. For each pair, collect the session ID, available task and attempt IDs, and locators for test decisions, tests, relevant rework, commands, and results. Include tests written, corrected, or discarded in favor of equivalent coverage when available. Use any observed consequence, known trigger, hypothesis ID, or orientation ID to prioritize inspection.
2. **Run `project-dreaming` once per project and feature.** Supply the collected evidence and limit inspection to the task and related attempts. Use targeted feature and learning-record lookups for deduplication or counterevidence. Request and verify the [analysis receipt](../../project-dreaming/references/CONTRACTS.md#analysis-receipt) before proceeding to `project-memory`.
3. **Resolve the review status.** A verified `recorded` or `no_hypothesis` receipt completes the review. Keep `incomplete` analysis pending with its reason and required input or action. Follow the receipt contract when the receipt is missing or invalid. Preserve the engineering outcome established in Step 4 and continue with any applicable documentation updates.
4. **Run `project-memory` when documentation needs updating or a previously validated handoff is available.** Update `docs/feature/{FEATURE_NAME}.md` whenever a feature is created or updated. Update OpenAPI/Swagger specs, GraphQL schemas, internal endpoint docs, input and output schemas, descriptions, and HTTP status codes as applicable. Forward any validated publication or withdrawal using the [handoff contract](../../project-dreaming/references/CONTRACTS.md#project-memory-handoff). `project-memory` creates missing baseline docs (`docs/README.md`, `docs/adr/ARCHITECTURE.md`, `docs/adr/TESTS.md`, `docs/business/intent.md`) within authorized scope.
5. **Verify any publication or withdrawal.** Return the `project-memory` receipt to [Dream Evaluator](../../dream-evaluator/SKILL.md), which verifies the canonical result and records the outcome for the corresponding ID. Preserve the retry trigger for any unresolved operation.
6. **Report back to the TDD orchestrator.** Return the analysis receipt for each project and feature, the documentation changes, the outcome of any publication or withdrawal, and any pending item with its reason and the action needed to resume.
