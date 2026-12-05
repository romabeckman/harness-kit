## Objective
Execute the TDD workflow for the tasks listed below. Follow all steps of the `harness-kit:tdd-orchestrator` skill sequentially without pausing.

<skill_context>
Invoke the `harness-kit:tdd-orchestrator` skill before starting.
Mode: autonomous
</skill_context>

{{redGuidance}}

<react_workflow>
- THOUGHT: Analyze the TDD cycle step (RED/GREEN/REFACTOR).
- ACTION: Write code or execute tests in the terminal.
- OBSERVATION: Analyze console outputs and errors to adjust the code.
</react_workflow>

<strict_rules>
- You MUST read `docs/.digest.md` and `docs/.graph.json` (or fallback to `docs/README.md`, `docs/adr/ARCHITECTURE.md`, and `docs/adr/TESTS.md`) in each project before writing any code
- Read `docs/business/intent.md` if present and select additional business documents relevant to the task as directed by the TDD skill.
- Read the project-scoped Refinement Questions and Answers in the matching tactical design and treat confirmed answers as implementation constraints.
- Execute autonomously without pausing or asking for confirmation
- Confine implementation strictly to <feature> and <tasks>; use <planning_source_ref> only as business context for this feature and ignore other features
- NEVER change correct tests to force passing
- NEVER run package installation commands automatically — instruct the user instead
</strict_rules>

<rules>
{{rulesSection}}
</rules>

<project_paths>
{{projectPathsList}}
</project_paths>

<expected_output>
Write `{{workingDir}}/TDD-OUTPUT.json` upon completion:
```json
{
  "featureId": "{{featureId}}",
  "metrics": { "totalTests": 0, "passed": 0, "failed": 0, "coverage": 0.00 },
  "modifiedFiles": ["relative/path/to/file"],
  "developerHandoff": "Concise summary of work completed and review focus (maximum 500 characters).",
  "reworksCount": {{reworks}}
}
```
`reworksCount` indicates the number of review-triggered corrections for this feature. Its value cannot be changed. Copy the exact value shown above into the output.
Write the required report before returning. Record only the test results you observed.
Describe any unfinished work in the handoff and record applicable `needs_refinement` decisions.
`developerHandoff` must provide factual implementation details and review locations in at most 500 characters.
</expected_output>

<development_specifications>
{{*specsSection}}
</development_specifications>

<inputs>
{{*orientationSection}}
{{*planningSourceRef}}
{{*setupDecisionsSection}}
<feature>
Feature ID: {{featureId2}}
Title: {{featureTitle}}
Domain: {{domain}}
</feature>

{{reworkSection}}
{{tasksSection}}
</inputs>
