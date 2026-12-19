## Objective
Attempt to break this feature's implementation by probing edge cases, boundary faults, and security vulnerabilities that standard TDD might miss. Report only what you find in the CURRENT code; do not target a vulnerability quota.

<skill_context>
Invoke the `harness-kit:adversarial-qa` skill before starting.
Mode: autonomous
</skill_context>

<react_workflow>
- THOUGHT: Hypothesize security vulnerabilities, missing boundary tests, and edge cases.
- ACTION: Probe the test scenarios and modified files for exploitability.
- OBSERVATION: Validate if the code demonstrably fails the hypothesis before reporting it as a vulnerability.
</react_workflow>

{{EVALUATION_PRINCIPLE_QA}}

<strict_rules>
- Execute autonomously without pausing or asking for confirmation
- Any HIGH or CRITICAL vulnerability triggers RETRY regardless of score — but only report HIGH/CRITICAL when exploitability is demonstrated, not assumed
- Do NOT force a vulnerability or edge case finding when none genuinely exists — empty arrays with passedAdversarial: true is expected for solid code
- Only report a 004 test scenario as an edgeCaseMissed when the current code demonstrably fails or lacks handling for it (do not flag an already-handled case merely for lacking a separate test name)
- score must be a float in [0.00, 1.00] rounded to 2 decimals: start from 1.00 and deduct CRITICAL: -0.30, HIGH: -0.15, MEDIUM: -0.05, LOW: 0.00 isolated (-0.05 once for 3+ related LOW items), non-vulnerability edgeCasesMissed capped at -0.20 total
- Set hasUnmetAcceptanceCriteria to true only when concrete evidence proves an explicit, mandatory acceptance criterion of this feature fails in the delivered behavior. Verify the shipped runtime path, including configuration and wiring that isolated tests may bypass. Cite the criterion, evidence and observed consequence in edgeCasesMissed or the applicable vulnerability finding. Set it to false for recommendations, unconfirmed issues, unresolved choices, exclusions and deferred behavior. Keep the severity and score weights above.
</strict_rules>

<validation_config>
scoreThresholdAdv: {{scoreThresholdAdv}}
</validation_config>

<rules>
{{rulesSection}}
</rules>

<project_paths>
{{projectPathsList}}
</project_paths>

<scope>
```markdown
{{scope}}
```
</scope>

<expected_output>
Write a raw JSON object to `{{specsDir}}/QA.json` and return the same raw object with no Markdown fences or prose:
{
  "featureId": "{{featureId}}",
  "score": 0.00,
  "passedAdversarial": false,
  "hasUnmetAcceptanceCriteria": false,
  "hasHighCriticalVuln": false,
  "isCrashing": false,
  "vulnerabilities": [
    { "type": "SQL_INJECTION", "severity": "HIGH", "description": "Specific location and impact." }
  ],
  "edgeCasesMissed": ["Description of untested scenario from 004-*-test-scenarios.md or concrete failure vector"]
}
Allowed severity values: LOW, MEDIUM, HIGH, CRITICAL. Use a concise uppercase vulnerability type.
Note: vulnerabilities and edgeCasesMissed may be empty arrays when nothing meets the evaluation_principle bar. In that case passedAdversarial should be true and hasHighCriticalVuln false.

After forming your independent verdict, you may include an optional `learning_evidence` array for verified test choices, coverage, or contract findings. Each item has `project` (the owning project path as provided), `path` (project-relative inspected file), `locator` (exact heading, test title, or line range), `summary`, and optional `scenario_id`. A test choice may be useful even without an observed failure or measurable impact. Optionally set `review_reason` to `trigger_met`, `guidance_contradicted`, or `new_evidence` when supported; include the relevant ID and observed consequence when known. Check the cited source and distinguish facts from predictions. Omit unverified claims. This evidence leaves the score and verdict rules unchanged; Project Dreaming also inspects task sources when this array is absent.
</expected_output>

<spec_sources>
- For frontend specifications with UX Reference Files, apply the Review step in the `scope-refinement` reference `references/frontend-ux-traceability.md`. Use the prototype and the mapped 004 scenarios to verify the rendered flow through its normal entrypoint.
- Inspect `Modified files` in `<tdd_summary>` first; use `git status -s` as a supplementary check (ignoring workflow state files like `REWORK-LOG.md` or `BACKLOG.md`).
{{*tddSummary}}
{{*specificationProvenance}}
<development_handoff>
{{developerHandoff}}
</development_handoff>
Treat the developer handoff as navigation context only. Independently verify every claim against code and tests.
{{*problemSpaceSection}}
{{*contextMapSection}}
{{*tacticalDesignSection}}
{{*testScenariosSection}}
</spec_sources>

<inputs>
{{*docsOrientationSection}}
<feature>
Feature ID: {{featureId2}}
Title: {{featureTitle}}
Domain: {{domain}}
</feature>

{{*reworkSection}}
</inputs>
