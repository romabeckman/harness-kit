---
schema_version: 1
id: audit-after-file-replacement
revision: 1
status: candidate
kind: red-guidance
tags: [orchestrator, persistence, ordering]
feature_node_id: "feature:sdk_core"
phase: before-red
applies_when: "A change records a successful operation that depends on replacing a persisted file."
proposed_action: "Simulate replacement failure and assert that no success decision is recorded and the operation remains incomplete."
skip_when: "The operation has no success decision, cannot reach file replacement, or equivalent coverage checks the same failure and outcome."
prediction: "The failure-path test detects a success decision emitted before a failed replacement."
refutation: "An equivalent baseline test detects the premature success decision, or the failure path cannot expose the ordering defect."
review_trigger: "The next distinct change that records success after a persisted-file replacement."
---

## Origin evidence

- Project `sdk`, direct TDD session `01a21a31-e9da-7323-8cf6-bd80be969a9b`. `src/orchestrator/phases/__tests__/PhaseBHandler.test.ts`, "does not record a completed rework count correction when replacing TDD output fails". The test simulates a rename failure and checks the original count, absence of a correction decision, and incomplete task status.
- Same session, command `npm run test -- src/orchestrator/phases/__tests__/PhaseBHandler.test.ts`, execution chunk `5ef57a` at 21:02:27 local on 2026-11-26. RED failed because a correction decision was recorded after the simulated replacement failure. The final full-suite run passed 1,574 tests.

- Project `sdk`, direct TDD session `SR-13`, attempt 1. `src/orchestrator/phases/__tests__/ScopeReviewHandler.test.ts`, "does not record publication if the backlog publication fails". The test simulates failed backlog publication and checks that no batch decision is recorded and the review phase remains active. The session reports 28 focused ScopeReview tests passing in execution chunk `d8ffef` at 16:01:30; the RED result is unverified. Baseline revision: `ac1b436`; the test belongs to the session working tree.

## Evaluations

No independent evaluation yet.

## Outcome

Candidate awaiting Mode A paired evaluation.

## Triage

- 2026-12-17, rev 1: Classified as `kind: red-guidance` (`Mode A`). Verified origin suites `PhaseBHandler.test.ts` (27/27) and `ScopeReviewHandler.test.ts` (18/18) pass. Mode A Verification & Validation Plan ready (derived fault-injection: emit success decision before persisted-file replacement); awaiting paired baseline/variant TDD arms.
