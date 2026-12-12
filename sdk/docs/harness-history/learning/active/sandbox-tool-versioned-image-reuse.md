---
schema_version: 1
id: sandbox-tool-versioned-image-reuse
revision: 1
status: candidate
feature_node_id: "F002"
phase: before-red
applies_when: "A task changes F002 manifest detection, image planning, or reuse for a package tool whose declared version requirement changes while its name stays the same."
proposed_action: "Use two otherwise identical manifests with different version requirements for one tool. Assert the resolved requirement is represented in the image plan/fingerprint and reuse cannot report an artifact ready unless the installed version satisfies the current requirement."
skip_when: "The product contract intentionally treats that tool as name-only, or equivalent coverage verifies the same version-aware plan and artifact contents."
prediction: "A presence-only tool test or name-only fingerprint reuses an artifact prepared for a different requirement and incorrectly reports it ready."
refutation: "The baseline distinguishes the requirements and validates a compatible artifact, or both declared requirements resolve to the same explicitly compatible version."
review_trigger: "The next distinct change to package manifest tool requirements, version resolution, image fingerprints, or prepared-image reuse."
---

## Origin evidence

- Project `sdk`, episode `F002-2`: `docs/specs/sandbox_configuration/attempt-2/TL.json`, `openPoints[0]`. The reviewer observed that package dependency names are detected without version specs and image-plan fingerprints include tool names; changing a dependency version can therefore reuse the prior tool artifact. The reported smoke check verifies presence/execution, not manifest-version satisfaction.
- Project `sdk`, current implementation: `src/sandbox/configuration/ProjectManifestDetector.ts`, `inspectPackageJson`, records dependency names in `tools`; `src/sandbox/configuration/SandboxImagePlanFactory.ts`, `create`, fingerprints runtimes, tool names and skills; `src/sandbox/configuration/SandboxConfigurationFingerprint.ts`, `createSandboxConfigurationFingerprint`, normalizes tool names without package versions.
- Project `sdk`, tests: `src/sandbox/configuration/__tests__/ProjectManifestDetector.test.ts`, `SC01/SC02/SC17`, asserts `vite` is detected from `^6.0.0` but does not assert a tool version; `src/sandbox/configuration/__tests__/SandboxImagePlanFactory.test.ts`, `SC22`, checks stable plans and runtime/base identity changes; `src/sandbox/configuration/__tests__/DockerSandboxImageProvisioner.test.ts`, `SC19/SC20/SC21/SC22`, checks selected image contents and reusable layers.
- Business contract: `docs/SANDBOX-PBB.md`, `PBI10` and Q14; prepare an image with selected project tools and reuse compatible layers.
- Resolution context: attempts `F002-0` and `F002-1` reported missing-tool provisioning and proposal-preservation gaps. `docs/specs/sandbox_configuration/attempt-2/handoff.json`, `developerHandoff`, reports those gaps addressed with real Docker tests for missing components and recovery that preserves detected requirements. The residual version-specific mismatch is the attempt-2 reviewer observation above.

The attempt-2 concern is verified against current detector, plan and test scope. Incorrect reuse under a changed version constraint remains a prediction, not an observed runtime failure.

- Project `sdk`, session `sdk-sandbox-tdd-20261212-01`, attempt 1. `src/sandbox/configuration/__tests__/SandboxConfigurationResolver.test.ts`, `SC22: invalidates the prepared image when the manifest changes with identical tool names`, changes the manifest fingerprint with the same detected names and checks for a different image reference. `src/sandbox/configuration/SandboxImagePlanFactory.ts`, `create`, includes the manifest in the plan key when supplied. `src/sandbox/configuration/SandboxConfigurationResolver.ts`, `resolvePreparationFailure`, supplies it for the recovered plan. The test establishes invalidation by fingerprint. It does not establish installed-version satisfaction.

## Evaluations

No independent evaluation yet.

## Outcome

Candidate awaiting the next distinct tool-version or image-reuse change.