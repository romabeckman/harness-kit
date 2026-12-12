---
schema_version: 1
id: sandbox-rebuild-stage-adoption-confirmation
revision: 1
status: candidate
feature_node_id: "F004"
phase: before-red
applies_when: "A task changes F004 rebuild/recovery when a pending manifest points to a stage that cannot be adopted or validated."
proposed_action: "Make the stage manager reject adoption for a pending run. Assert rebuild returns an explicit loss-impact/confirmation outcome before any container replacement, that cancellation preserves recovery state and any stage bytes, and that any confirmed action is bound to the exact run and impact plan."
skip_when: "Equivalent coverage exercises stage-adoption failure and the exact confirmation boundary, or stage validation is guaranteed before this code path by a verified invariant."
prediction: "The test detects rebuild escaping from stage adoption before the operator receives the pending-work warning and confirmation required for loss."
refutation: "Equivalent baseline coverage verifies the warning/confirmation path when adoption fails, or adoption failure cannot occur for the selected manifest."
review_trigger: "The next distinct change to sandbox rebuild, stage adoption/validation, or recovery of pending work."
---

## Origin evidence

- Project `sdk`, episode `F004-0`: `docs/specs/sandbox_management/attempt-0/TL.json`, `openPoints[0]`. The reviewer observed that `SandboxRebuildService.rebuild` awaits stage adoption before its missing-container confirmation path; failed adoption throws without the U12 loss-impact confirmation.
- Project `sdk`, implementation: `src/sandbox/management/SandboxRebuildService.ts`, `rebuild`, adopts the stage before calling `provider.reconnect`; the confirmation-required result is returned only after a missing-container error.
- Project `sdk`, test coverage: `src/sandbox/management/__tests__/SandboxRebuildService.test.ts`, `U12 rejects a stale or absent confirmation and leaves pending data intact`; the fixture's `stages.adopt` resolves successfully, so this test does not exercise adoption failure.
- Planned contract: `docs/specs/sandbox_management/004-sdk-test-scenarios.md`, `U12`; includes a pending stage that cannot be validated. `docs/SANDBOX-PBB.md`, `PBI22`; requires warning about pending work before confirming loss.
- Attempt outcome: `docs/specs/sandbox_management/attempt-0/handoff.json`, `developerHandoff`, reports the suite passing. This does not close the reviewer gap because the specific stage-adoption failure is absent from the cited unit test.

The sequencing defect is verified against the implementation and its unit fixture. Detection of the missing confirmation on a failing stage remains a prediction; no new test was run.

- Project `sdk`, session `sdk-sandbox-tdd-20261212-01`, attempt 1. `src/sandbox/management/__tests__/SandboxRebuildService.test.ts`, `U12: warns about pending work when the saved stage cannot be adopted`, rejects adoption, passes a stale token and checks the warning and preservation of resources and manifest. `src/sandbox/management/SandboxRebuildService.ts`, `rebuild`, now stops and advises restoring the stage. The exact confirmation boundary still applies when a usable stage is present and the container is missing.

## Evaluations

No independent evaluation yet.

## Outcome

Candidate awaiting the next distinct rebuild/stage-validation change.