---
schema_version: 1
id: report-mutually-exclusive-grouping
revision: 1
status: candidate
kind: red-guidance
tags: [cli, report, grouping]
feature_node_id: "feature:sdk_cli"
phase: before-red
applies_when: "A CLI report option selects one of multiple mutually exclusive output groupings."
proposed_action: "Test that the selected grouping is present and the other grouping is absent, and check the default separately."
skip_when: "The option explicitly adds a grouping or equivalent coverage already checks both selection and exclusion."
prediction: "The selected tests detect an implementation that appends the new grouping while still printing the old one."
refutation: "An equivalent existing test already detects that duplicate output, or the added exclusion check does not detect it on a distinct task."
review_trigger: "Next distinct task changing a CLI report option that selects an exclusive grouping."
---

## Origin evidence

- Project `sdk`, task `CLI-REPORT-PHASE-ONLY-2026-12-13`, attempt 1. `src/cli/services/report/__tests__/report-service.test.ts`, `renders only phase grouping when called with --phase` and `renders skill grouping by default`: the first checks presence of phase output and absence of the skill header and row; the second checks the default grouping. Before the change, revision `785d6fcc08292959fbe88a0eee600e6fc5821462`, the phase test asserted only phase output presence.
- The direct TDD session reported `npm run test -- src/cli/services/report/__tests__/report-service.test.ts`, execution chunk `921f3e`, failed at the new exclusion assertion and showed both tables. The same command after implementation, chunk `72017d`, passed 5 tests. Detection on a distinct task remains a prediction.

## Evaluations

## Outcome

Candidate awaiting Mode A paired evaluation.

## Triage

- 2026-12-17, rev 1: Classified as `kind: red-guidance` (`Mode A`). Verified origin suite `report-service.test.ts` passes (5/5). Mode A Verification & Validation Plan ready (derived fault-injection: append secondary grouping when exclusive CLI flag is passed); awaiting paired baseline/variant TDD arms.
