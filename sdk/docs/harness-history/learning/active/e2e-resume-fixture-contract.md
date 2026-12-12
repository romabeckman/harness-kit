---
schema_version: 1
id: e2e-resume-fixture-contract
revision: 1
status: candidate
feature_node_id: "feature:e2e_testing_suite"
phase: before-red
applies_when: "A task changes an E2E fixture that resumes a development run using prewritten orchestration state or a mock development report."
proposed_action: "Load the fixture with the real task parser and assert that the active feature resolves to its intended tasks before launching the CLI. Verify that the mock emits the report for that feature and domain during development."
skip_when: "An equivalent fixture test already checks the persisted state and current report lifecycle for the same resume path."
prediction: "The fixture check identifies stale task columns or an absent current report before a subprocess failure can obscure the intended scenario."
refutation: "The scenario already uses a verified state writer and current report generation, or fixture prechecks do not identify mismatches earlier."
review_trigger: "The next distinct E2E resume fixture or development-state contract change."
---

## Origin evidence

- Project `sdk`, session `sdk-sandbox-tdd-20261212-01`, attempt 1. `tests/e2e/scenarios/04-multi-project-readonly-steering.test.ts`, `devState` and `developmentReport`, seed the seven-column task table and select the mock report target.
- Project `sdk`, session `sdk-sandbox-tdd-20261212-01`, attempt 1. `src/file-state/parsers/DevStateParser.ts`, `DevStateParser.parse`, skips rows with fewer than seven columns.
- Project `sdk`, session `sdk-sandbox-tdd-20261212-01`, attempt 1. `tests/e2e/helpers/MockAgentCli.ts`, `setupMockAgent`, emits the targeted report during invocation. `src/orchestrator/phases/DevelopmentHandler.ts`, `executeDevelopment`, clears the previous report before development.

## Evaluations

Awaiting independent evaluation.

## Outcome

Candidate awaiting the next distinct matching task.
