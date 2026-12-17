---
schema_version: 1
id: utf8-bom-first-line-parser
revision: 1
status: codified
kind: memory-rule
tags: [encoding, parser, bug-fix]
origin_type: bug-fix
target_destination: "adr:architecture"
codified_in:
  - path: "docs/adr/ARCHITECTURE.md"
    locator: "REQUIRED: Read and write all JSON files as UTF-8 without a byte order mark (BOM); strip a leading \\uFEFF when reading agent-written or external files"
  - path: "docs/adr/ARCHITECTURE.md"
    locator: "PROHIBITED: Emit a UTF-8 BOM (\\uFEFF) when writing JSON or text state artifacts"
  - path: "docs/.digest.md"
    locator: "read/write UTF-8 JSON without BOM and strip leading `\\uFEFF` on external/agent-written files"
feature_node_id: "feature:sdk_core"
phase: before-red
applies_when: "A change in sdk_core adds or modifies a parser or validator that reads an agent-written or external text/Markdown file using start-of-file or line-prefix matching."
proposed_action: "Test line 1 prefixed with a UTF-8 BOM (\\uFEFF) immediately before the expected prefix or token, checking both acceptance and mismatch rejection."
skip_when: "The parser delegates exclusively to an already BOM-covered reader, explicitly rejects BOM-prefixed input by contract, or equivalent tests already cover \\uFEFF on line 1."
prediction: "A line-1 UTF-8 BOM fixture fails in RED when a new or updated text parser splits lines or matches prefixes without stripping a leading \\uFEFF."
refutation: "An equivalent baseline test detects the missing BOM strip on the changed parser, or the changed path relies solely on an already-covered BOM-stripping reader or rejects BOM by contract."
review_trigger: "The next distinct sdk_core task that adds or modifies a line-oriented or text-file parser/validator for agent-written or external files."
---

## Origin evidence

- Project `sdk`, direct TDD session `913f9612-20fb-495b-b8c6-e0e7ad1fa5f2`. `src/orchestrator/services/ScopeReviewBatch.ts` (`validateScopeReviewMemory`) previously split lines before checking `line.startsWith('Pending-Gaps:')` without stripping a leading UTF-8 BOM (`\uFEFF`), while `readScopeReviewResult` in the same file already stripped `/^\uFEFF/` and `src/orchestrator/phases/__tests__/ScopeReviewHandler.test.ts` (`"accepts an operational result written with a UTF-8 BOM"`) only covered BOM on the JSON output file. The issue surfaced when project `cms` wrote `SCOPE_REVIEW.md` with a UTF-8 BOM before `Pending-Gaps: [...]` on line 1.
- Same project and session, `src/orchestrator/services/__tests__/ScopeReviewBatch.test.ts` (`"accepts a UTF-8 BOM preceding the first pending-gaps line"`) verifies both acceptance and disagreement rejection when `\uFEFF` precedes `Pending-Gaps:` on line 1. `src/orchestrator/phases/__tests__/ScopeReviewHandler.test.ts` (`"publishes a validated batch when review memory starts with a UTF-8 BOM"`) verifies end-to-end batch publication with a BOM-prefixed `SCOPE_REVIEW.md`.
- Same project and session, post-fix verification with `npx vitest run src/orchestrator/services/__tests__/ScopeReviewBatch.test.ts src/orchestrator/phases/__tests__/ScopeReviewHandler.test.ts` passed 2 files, 30/30 tests. Step 4 also reported `npm run build; npm run typecheck; npm run lint` exit 0, `npx vitest run tests/integration/qa-browser-runtime.test.ts` 4/4 passed, `npx vitest run src/agent-runner/erase/__tests__/AbstractCLIErase.test.ts` 19/19 passed, and `npx vitest run --exclude src/agent-runner/erase/__tests__/AbstractCLIErase.test.ts` 165/166 files (1697/1698 tests passed; `qa-browser-runtime.test.ts` timed out on 300ms abort under parallel load, passed 4/4 isolated). The pre-fix RED execution was not observed; detection on a future distinct task remains a prediction.

## Evaluations

### eval-mode-b-20261217

- Revision and freeze: 1, 2026-12-17, Mode B (Invariant & Memory Verification)
- Frozen condition, action and exception: Line-oriented or text-file parser reading agent-written or external files strips leading `\uFEFF`; skip if already handled or BOM rejected by contract.
- Verification & Validation Plan: (1) Check canonical Project Memory (`docs/adr/ARCHITECTURE.md`, `docs/.digest.md`); (2) Verify `ScopeReviewBatch.ts` / `PhaseFileUtils.ts` / `TddOutputService.ts` alignment; (3) Re-run `ScopeReviewBatch.test.ts` and `ScopeReviewHandler.test.ts`.
- Observed results:
  - Canonical memory check: Confirmed codified in `docs/adr/ARCHITECTURE.md` (REQUIRED and PROHIBITED UTF-8 BOM rules) and `docs/.digest.md`.
  - Regression test verification: `npx vitest run src/downstream/orchestrator/services/__tests__/ScopeReviewBatch.test.ts src/downstream/orchestrator/phases/__tests__/ScopeReviewHandler.test.ts` passed 2 files, 31/31 tests.
- Decision and rationale: `codified` — invariant is already documented in canonical Project Memory and covered by passing regression tests.

## Outcome

Archived as `codified` on 2026-12-17. Codified in `docs/adr/ARCHITECTURE.md` and `docs/.digest.md`.
