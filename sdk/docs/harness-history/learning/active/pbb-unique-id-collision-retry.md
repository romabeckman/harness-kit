---
schema_version: 1
id: pbb-unique-id-collision-retry
revision: 1
status: candidate
kind: red-guidance
tags: [refinement, pbb, collision-retry]
feature_node_id: "feature:sdk_refinement"
phase: before-red
applies_when: "A task changes PBB directory reservation, unique-ID generation, or EEXIST collision-retry logic in saveRefinement."
proposed_action: "Force an initial EEXIST on mkdirSync for the generated PBB directory and assert saveRefinement retries with a new ID and publishes PBB.md, while non-EEXIST errors propagate."
skip_when: "Equivalent coverage already exercises EEXIST collision retry on the PBB directory reservation path, or the change does not touch directory reservation or retry logic."
prediction: "The collision-retry test fails before implementation if EEXIST retry is missing or loops infinitely, while happy-path unique-ID tests pass."
refutation: "On a distinct comparable task, an existing baseline test detects the same EEXIST retry defect, or the proposed test fails to distinguish broken retry handling."
review_trigger: "The next task modifying PBB directory reservation, unique-ID generation, or saveRefinement collision/error handling."
---

## Origin evidence

- Project `sdk`, direct TDD session `ab592fc8-b6b9-45d0-9cb2-3ef6af5f9b33`. `src/infrastructure/file-state/FileStateManager.ts#saveRefinement` replaced scope-slug PBB directory generation with a generated 20-character hex ID (`randomBytes(10).toString('hex')`) in a `while (true)` loop that retries `mkdirSync(directory)` on `EEXIST` and rethrows other errors.
- Same project and session. `src/downstream/orchestrator/phases/__tests__/RefinementPublication.test.ts#publishes the PBB at a generated unique-id path (max 20 chars) and resolves it from persisted bootstrap state on resume` and `src/downstream/orchestrator/phases/__tests__/ScopeReviewHandler.test.ts#passes the registered PBB to scope review and preserves its path in bootstrap state` verify the generated unique-id format, max 20-char length, and distinctness across calls on happy paths, without exercising an `EEXIST` directory collision.
- Same project and session. Post-edit verification exited 0 for `npm run lint`, `npm run build`, `npm run typecheck`, and `npm run test` (171 test files passed, 1743 tests passed).

## Evaluations

No independent evaluation recorded.

## Outcome

Candidate awaiting Mode A paired evaluation.

## Triage

- 2026-12-17, rev 1: Classified as `kind: red-guidance` (`Mode A`). Verified origin suite `RefinementPublication.test.ts` passes (34/34). Mode A Verification & Validation Plan ready (derived fault-injection: force `EEXIST` on `mkdirSync` in `saveRefinement`); awaiting paired baseline/variant TDD arms.
