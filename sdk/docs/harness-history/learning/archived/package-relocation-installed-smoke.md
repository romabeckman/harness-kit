---
schema_version: 1
id: package-relocation-installed-smoke
revision: 1
status: qa_promoted
kind: qa-scenario
tags: [package, smoke, packaging]
feature_node_id: "feature:sdk_package"
phase: before-red
applies_when: "A change relocates build inputs or generated entrypoints in the SDK package."
proposed_action: "Check a clean-built tarball installed in a separate directory, including the public API and direct CLI or server entry affected by the change."
skip_when: "An equivalent isolated installed-package check already covers all affected entries and assets."
prediction: "The installed-package check detects a missing generated entry or required asset before review when source-level checks pass."
refutation: "The normal starting test suite detects the same missing entry or asset, or the installed-package check duplicates equivalent coverage."
review_trigger: "The next task that relocates package build inputs, generated entrypoints, or required runtime assets."
---

## Origin evidence

- Project `.`, direct TDD session `sdk-source-reorganization-20261214-01`: `tests/unit/t35-source-reorganization.test.ts`, `groups modules under frontend, downstream, infrastructure, and shared` checks source paths, while `tests/unit/t15-public-api.test.ts`, `T15 — Public API (src/index.ts)` imports the source facade. These definitions do not themselves exercise an installed tarball. `docs/specs/sdk_source_reorganization/004-sdk-test-scenarios.md`, F01 and F02, specifies checks from a separately installed tarball. The effect on detection is a prediction; no missing-asset regression is established by this evidence.

## Evaluations

### eval-mode-d-20261217

- Revision and freeze: 1, 2026-12-17, Mode D (Runtime / E2E / Packaging Verification)
- Verification & Validation Plan: Build clean tarball via `npm pack`, unpack in isolated temp directory, verify public API (`require('@romabeckman/hrns')`) and direct CLI entry (`dist/cli/run.js --help`).
- Observed results: `npm pack` packaged 947 files (516.4 kB); isolated unpack verified `EXPORTS: 57` and `dist/cli/run.js --help` exited 0 (`@romabeckman/harness-kit — autonomous orchestrator`). Source-level unit tests (`t15-public-api.test.ts`, `t35-source-reorganization.test.ts`) do not exercise the tarball boundary.
- Decision and rationale: `qa_promoted` — verified packaging boundary outside source-level unit tests.

## Outcome

Archived as `qa_promoted` on 2026-12-17. QA scenario: `docs/harness-history/learning/qa-scenarios/package-relocation-installed-smoke.md`.
