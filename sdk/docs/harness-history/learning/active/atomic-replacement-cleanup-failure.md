---
schema_version: 1
id: atomic-replacement-cleanup-failure
revision: 1
status: candidate
kind: red-guidance
tags: [state, atomic-write, cleanup]
feature_node_id: "feature:sdk_state"
phase: before-red
applies_when: "A change modifies error handling around temporary-file cleanup after atomic replacement."
proposed_action: "Exercise a cleanup failure together with a replacement failure and with a successful copy fallback, asserting the original error or successful result and destination bytes."
skip_when: "Equivalent tests already cover both cleanup outcomes or the change cannot affect replacement cleanup."
prediction: "The combined failure tests detect a cleanup error that masks the replacement result before review."
refutation: "The baseline test selection detects the same masking or equivalent coverage already exercises both outcomes."
review_trigger: "The next distinct change to cleanup handling for atomic replacement."
---

## Origin evidence

- Project `.`, direct TDD session `sdk-reorg-review`. `src/infrastructure/file-system/__tests__/AtomicFileWriter.test.ts`, tests "preserves the rename error when temporary file cleanup also fails" and "reports a successful Windows copy even when temporary file cleanup fails" assert both outcomes and destination contents. The session RED command failed those assertions before the cleanup handling changed. The prediction concerns a distinct future task.

## Evaluations

None yet.

## Outcome

Candidate pending an independent Mode A paired evaluation on a distinct applicable task.

## Triage

- 2026-12-17, rev 1: Classified as `kind: red-guidance` (`Mode A`). Verified origin suite `src/infrastructure/file-system/__tests__/AtomicFileWriter.test.ts` passes (5/5). Mode A Verification & Validation Plan ready (derived fault-injection: mask rename error with cleanup error in isolated copy); awaiting paired baseline/variant TDD arms.
