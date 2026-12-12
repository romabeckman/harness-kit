---
doc_type: feature
domain: sandbox_configuration
stack: [TypeScript, Node.js, Docker]
node_id: "feature:sandbox_configuration"
tags: [sandbox, configuration, docker, provisioning]
edges:
  - relation: implements
    target: "adr:architecture"
  - relation: tested_by
    target: "adr:tests"
  - relation: depends_on
    target: "feature:sandbox_execution"
    read: must
  - relation: references
    target: "feature:sdk_cli"
    read: optional
    when: "When changing hrns run sandbox options or configuration input prompts."
updated: 2026-12-12
---

```graph
{"node_id":"feature:sandbox_configuration","domain":"sandbox_configuration","implements":["adr:architecture"],"tested_by":["adr:tests"],"entrypoints":["src/cli/services/run-service.ts"],"registration_files":[],"reference_files":["src/sandbox/configuration/SandboxConfigurationResolver.ts","src/sandbox/configuration/DockerSandboxImageProvisioner.ts"],"code_files":["src/sandbox/configuration/SandboxConfigurationFingerprint.ts","src/sandbox/configuration/types.ts","src/sandbox/configuration/SandboxImagePlanFactory.ts"],"test_files":["src/cli/services/__tests__/run-service.test.ts","src/sandbox/configuration/__tests__/DockerSandboxImageProvisioner.test.ts","src/sandbox/configuration/__tests__/SandboxConfigurationResolver.test.ts","src/sandbox/configuration/__tests__/SandboxConfigurationStore.test.ts","src/sandbox/configuration/__tests__/validateSandboxConfiguration.test.ts","tests/e2e/integration/cli-sandbox-configuration.test.ts","tests/helpers/SandboxFixture.ts"],"knowledge":{"schema_version":1,"entities":[{"id":"capability:sandbox-autoconfiguration","type":"capability","label":"Sandbox autoconfiguration","definition":"Infer the project runtime plan and prepare a compatible, reusable Docker image for sandbox execution.","aliases":[]},{"id":"rule:manifest-bound-configuration","type":"rule","label":"Manifest-bound configuration","definition":"Configuration reuse is tied to inspected project inputs and the selected runner and image plan.","aliases":[]},{"id":"contract:sandbox-image-plan","type":"contract","label":"Sandbox image plan","definition":"An image plan contains selected runner, immutable base identity, runtime versions, tool names, skill names, and a configuration fingerprint.","aliases":[]}],"claims":[{"id":"claim:execution-dependency","subject":"capability:sandbox-autoconfiguration","relation":"depends_on","object":"feature:sandbox_execution#contract:sandbox-runner-selection","statement":"Prepared configuration supplies a runner and image consumed by the sandbox runner-selection and execution boundary.","kind":"observation","status":"supported","evidence":[{"kind":"code","source":"src/cli/services/run-service.ts","locator":"createDefaultSandboxRuntime; sandbox configuration branch in cmdRun","snapshot":null},{"kind":"code","source":"src/sandbox/configuration/SandboxConfigurationResolver.ts","locator":"resolve ready configuration result","snapshot":null}],"derived_from":[],"gap":null},{"id":"claim:manifest-detection-and-cache","subject":"capability:sandbox-autoconfiguration","relation":"constrained_by","object":"rule:manifest-bound-configuration","statement":"The detector fingerprints recognized project manifest inputs; the resolver checks cached configuration against current inputs and presents required fields when detection or preparation leaves a gap.","kind":"observation","status":"supported","evidence":[{"kind":"code","source":"src/sandbox/configuration/ProjectManifestDetector.ts","locator":"inspect; toInputs","snapshot":null},{"kind":"code","source":"src/sandbox/configuration/SandboxConfigurationResolver.ts","locator":"resolve; resolvePreparationFailure","snapshot":null},{"kind":"code","source":"src/sandbox/configuration/SandboxConfigurationStore.ts","locator":"load; save","snapshot":null}],"derived_from":[],"gap":null},{"id":"claim:versioned-image-inputs","subject":"capability:sandbox-autoconfiguration","relation":"exposes","object":"contract:sandbox-image-plan","statement":"Image plans pin runtime versions and immutable base image identity while tracking tools and skills by name; the plan does not record individual tool or skill package versions.","kind":"observation","status":"supported","evidence":[{"kind":"code","source":"src/sandbox/configuration/SandboxImagePlanFactory.ts","locator":"create; normalizeRuntimes; normalizeNames","snapshot":null},{"kind":"code","source":"src/sandbox/configuration/DockerSandboxImageProvisioner.ts","locator":"resolveImageIdentity; inspect; validateContents","snapshot":null}],"derived_from":[],"gap":null},{"id":"claim:matching-image-reuse","subject":"capability:sandbox-autoconfiguration","relation":"constrained_by","object":"rule:manifest-bound-configuration","statement":"The resolver includes the current manifest fingerprint in the image plan key for initial configuration and preparation recovery. Reuse checks that key, base image identity, and component source identity before validating requested contents.","kind":"observation","status":"supported","evidence":[{"kind":"code","source":"src/sandbox/configuration/SandboxConfigurationResolver.ts","locator":"resolve; resolvePreparationFailure","snapshot":null},{"kind":"code","source":"src/sandbox/configuration/SandboxImagePlanFactory.ts","locator":"create","snapshot":null},{"kind":"code","source":"src/sandbox/configuration/DockerSandboxImageProvisioner.ts","locator":"provision; inspect; validateContents","snapshot":null},{"kind":"test_definition","source":"src/sandbox/configuration/__tests__/SandboxConfigurationResolver.test.ts","locator":"SC22: invalidates the prepared image when the manifest changes with identical tool names","snapshot":null}],"derived_from":[],"gap":null},{"id":"claim:required-input-recovery","subject":"capability:sandbox-autoconfiguration","relation":null,"object":null,"statement":"The resolver may use a proposal port only when required configuration remains unresolved or image preparation fails, then validates the proposal against current manifest requirements before caching.","kind":"observation","status":"supported","evidence":[{"kind":"code","source":"src/sandbox/configuration/SandboxConfigurationResolver.ts","locator":"resolve; resolvePreparationFailure; validateSandboxConfiguration","snapshot":null}],"derived_from":[],"gap":null},{"id":"claim:autoconfiguration-requirement","subject":"capability:sandbox-autoconfiguration","relation":"constrained_by","object":"rule:manifest-bound-configuration","statement":"Infer runtime configuration from project manifests and ask only for required fields that remain unresolved; validate any proposal before using it.","kind":"requirement","status":"supported","evidence":[{"kind":"specification","source":"docs/SANDBOX-PBB.md","locator":"PBI07–09; Q03, Q04, Q11, Q12","snapshot":null}],"derived_from":[],"gap":null}]}}
```

# Sandbox Autoconfiguration

Infers project runtime requirements and provisions a Docker image plan for isolated execution.

## OVERVIEW

The configuration resolver reads recognized manifests, runtime pins, and package manager inputs, then asks only for fields it cannot resolve safely. The provisioner validates the resulting plan and reuses only an image whose plan and immutable base/component identities match.

## FOLDER STRUCTURE
```text
src/
├── cli/                         # Sandbox run composition and input prompts
├── file-state/                  # Atomic project configuration persistence
└── sandbox/configuration/       # Detection, planning, validation, and Docker image provisioning
tests/
└── e2e/integration/             # End-to-end CLI configuration scenarios
```

## MAIN CONCEPTS

- **Manifest snapshot**: Supported files are fingerprinted and summarized into runtime, package manager, tool, and unresolved-field inputs.
- **Configuration cache**: Validated configuration is stored in the project under `.harness-kit/sandbox-config.json` through the file-state adapter.
- **Image plan**: The plan selects a runner, runtime versions, tools, skills, and an immutable base image identity. Its fingerprint incorporates recognized manifest contents, including after preparation recovery. The provisioner checks image labels and contents before reuse.

## HOW TO CONFIGURE

### Prerequisites
1. Start Docker and select a supported sandbox runner.
2. Provide any project inputs that cannot be inferred from recognized manifests.
3. When the base image lacks required components, configure a trusted local component source image.

### Steps
1. The configuration resolver is entered through `hrns run --sandbox`; review the execution guide's host-side delivery limit before use.
2. Review prompts for missing runtime, version, runner, package manager, or other required fields.
3. Let the resolver validate the completed plan against the current manifest before it is cached and provisioned.

## PARAMETERS / CONFIGURATIONS

| Name | Type | Required | Description | Default |
|---|---|---|---|---|
| Project manifests | files | No | Recognized Node.js, Python, Go, and Rust inputs are read for requirements. | Detect available inputs |
| Runtime/version | string | When unresolved | Required when supported inputs do not determine a safe runtime version. | Prompt or fail without interaction |
| Package manager | string | When unresolved | Resolve conflicting or missing manager inputs. | Prompt or fail without interaction |
| Base image | Docker image | No | Must be available locally and resolve to an immutable image identity. | Configured/default image |
| Component source | local Docker image | Conditional | Supplies planned runner/tools/skills missing from the selected base. | None |

## BEST PRACTICES

REQUIRED: Keep the configuration cache project-local and let the resolver invalidate it and create a new prepared-image key when recognized manifest inputs change.

REQUIRED: Use an immutable base image identity and a trusted local component source when the base is missing planned components.

REQUIRED: Review user-provided or proposed values; the resolver validates them but does not establish that their versions meet every vendor compatibility contract.

PROHIBITED: Assume tools and skills are pinned to exact package versions by the current image plan; those inputs are tracked by name.

## LIMITS

The manifest detector covers selected runtime ecosystems and reports unsupported or conflicting inputs for operator resolution. The image plan pins runtime versions and image identities, but tool and skill package versions are not individually captured. Docker remains an external prerequisite and is never installed automatically.

## REFERENCES

- [**ARCHITECTURE.md**](../../adr/ARCHITECTURE.md): Configuration and provisioning are outbound adapters in the sandbox module.
- [**TESTS.md**](../../adr/TESTS.md): Configuration tests cover resolver and image provisioning boundaries.
- [**ISOLATED_DOCKER_CLI_EXECUTION.md**](./ISOLATED_DOCKER_CLI_EXECUTION.md): Accepted runner and container execution boundary.
- [**SDK_CLI.md**](../cli/sdk_cli.md): CLI flags and prompts for sandbox configuration.
