# Shared guidance and evidence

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
