---
schema_version: 1
id: sandbox-cli-contract-preflight
revision: 1
status: candidate
feature_node_id: "F001"
phase: before-red
applies_when: "A task changes F001 runner selection, image validation, or CLI preflight."
proposed_action: "Use an installed but contract-incompatible supported CLI fixture and a compatible control. Assert preflight validates the runner contract and blocks workflow dispatch for the incompatible fixture."
skip_when: "Equivalent coverage checks the same CLI capability/version contract, or the changed contract intentionally defers compatibility detection to an isolated invocation."
prediction: "The focused test fails if preflight accepts binary presence alone and the first workflow invocation encounters the incompatibility."
refutation: "Equivalent baseline coverage already detects the mismatch, or the test cannot distinguish presence from compatibility."
review_trigger: "The next distinct change to sandbox CLI compatibility probing, runner capability support, or image validation."
---

## Origin evidence

- Project `sdk`, episode `F001-1`: `docs/specs/sandbox_execution/attempt-1/TL.json`, `openPoints[0]`. The reviewer observed that `CliCompatibilityProbe.validate` delegates to `DockerSandboxProvider.verifyImage`, which checks for the selected binary and Node, and asked how an incompatible CLI command/argument contract is rejected before a workflow phase.
- Project `sdk`, current implementation: `src/sandbox/DockerSandboxProvider.ts`, `verifyImage`; the probes run `command -v` for the selected CLI and Node. `src/sandbox/CliCompatibilityProbe.ts`, `validate`, rejects unsupported runner names and delegates image validation.
- Project `sdk`, test coverage: `src/sandbox/__tests__/DockerPreflight.test.ts`, `U07: rejects unsupported runners before compatibility or workflow dispatch`. This checks unsupported runner names, not an installed but incompatible supported CLI.
- Business contract: `docs/SANDBOX-PBB.md`, `PBI06`; an incompatibility prevents workflow start and is reported.

The reviewer observation is verified against the code and test contents. The proposed failure detection is a prediction; no unrecorded test result is claimed.

## Evaluations

No independent evaluation yet.

## Outcome

Candidate awaiting the next distinct CLI-compatibility change.