---
doc_type: feature
domain: sandbox_execution
stack: [TypeScript, Node.js, Docker]
node_id: "feature:sandbox_execution"
tags: [sandbox, isolation, docker, cli]
edges:
  - relation: implements
    target: "adr:architecture"
  - relation: tested_by
    target: "adr:tests"
  - relation: references
    target: "feature:sdk_agent_runner"
    read: optional
    when: "When changing runner process execution or credential handling."
  - relation: references
    target: "feature:sandbox_management"
    read: optional
    when: "When inspecting retained sandbox runs or resources."
  - relation: references
    target: "feature:sandbox_delivery"
    read: optional
    when: "When changing host-side delivery, compensation, or resume handling."
updated: 2026-12-12
---

```graph
{"node_id":"feature:sandbox_execution","domain":"sandbox_execution","implements":["adr:architecture"],"tested_by":["adr:tests"],"entrypoints":["src/cli/run.ts","src/cli/services/run-service.ts"],"registration_files":["src/agent-runner/AgentRunnerFactory.ts"],"reference_files":["src/sandbox/SandboxRunCoordinator.ts","src/sandbox/DockerSandboxProvider.ts"],"code_files":["src/agent-runner/AbstractCliRunner.ts","src/agent-runner/IAgentProcessExecutor.ts","src/cli/utils/constants.ts","src/cli/utils/run-args-parser.ts","src/index.ts","src/sandbox/CliCompatibilityProbe.ts","src/sandbox/delivery/SandboxFeatureDeliverySession.ts","src/sandbox/delivery/types.ts","src/sandbox/DockerPreflight.ts","src/sandbox/errors.ts","src/sandbox/PhaseNetworkPolicy.ts","src/sandbox/SandboxAuthBroker.ts","src/sandbox/types.ts","src/sandbox/WorkspaceExclusionPolicy.ts","src/sandbox/WorkspaceSnapshotService.ts"],"test_files":["src/agent-runner/__tests__/SandboxedCliRunner.test.ts","src/cli/services/__tests__/run-service.test.ts","src/cli/utils/__tests__/run-args-parser.test.ts","src/sandbox/__tests__/DockerPreflight.test.ts","src/sandbox/__tests__/DockerSandboxProvider.test.ts","src/sandbox/__tests__/EgressProxy.test.ts","src/sandbox/__tests__/SandboxPolicy.test.ts","src/sandbox/__tests__/WorkspaceSnapshotService.test.ts","tests/e2e/integration/sandbox-execution.test.ts","tests/helpers/SandboxFixture.ts","tests/unit/t23-abstract-cli-runner.test.ts"],"knowledge":{"schema_version":1,"entities":[{"id":"capability:sandboxed-cli-execution","type":"capability","label":"Sandboxed CLI execution","definition":"Run a supported agent CLI against a project stage through a Docker execution adapter.","aliases":[]},{"id":"rule:separate-project-stage","type":"rule","label":"Separate project stage","definition":"Agent execution operates on an independent staged copy of one selected project.","aliases":[]},{"id":"rule:phase-egress-allowlist","type":"rule","label":"Phase egress allowlist","definition":"Network access is constrained by explicit destination policies for each orchestration phase; missing policies deny access.","aliases":[]},{"id":"contract:sandbox-runner-selection","type":"contract","label":"Sandbox runner selection","definition":"Accept only supported CLI runners and require the selected Docker image to contain the runner and policy-proxy runtime.","aliases":[]},{"id":"contract:runner-scoped-auth-grant","type":"contract","label":"Runner-scoped sandbox auth grant","definition":"Provide only allowlisted, runner-specific credential values through the sandbox executor's separate authentication channel.","aliases":[]}],"claims":[{"id":"claim:isolated-execution-requirement","subject":"capability:sandboxed-cli-execution","relation":"constrained_by","object":"rule:separate-project-stage","statement":"Sandbox execution uses an independent project copy so the agent does not write directly to the original project or other projects.","kind":"requirement","status":"supported","evidence":[{"kind":"specification","source":"docs/SANDBOX-PBB.md","locator":"PBI02 and PBI03; Q01 and Q13","snapshot":null}],"derived_from":[],"gap":null},{"id":"claim:run-composition","subject":"capability:sandboxed-cli-execution","relation":"exposes","object":"contract:sandbox-runner-selection","statement":"The coordinator completes Docker and image preflight, prepares runner authentication, stages one project, starts the container, and supplies a Docker-backed process executor; startup failure does not fall back to host process execution.","kind":"observation","status":"supported","evidence":[{"kind":"code","source":"src/sandbox/SandboxRunCoordinator.ts","locator":"create","snapshot":null},{"kind":"code","source":"src/sandbox/DockerPreflight.ts","locator":"execute","snapshot":null}],"derived_from":[],"gap":null},{"id":"claim:stage-path-boundary","subject":"capability:sandboxed-cli-execution","relation":"constrained_by","object":"rule:separate-project-stage","statement":"The workspace service stages current-tree or Git-ref inputs outside the project root, and the Docker executor maps runner paths into the staged container workspace.","kind":"observation","status":"supported","evidence":[{"kind":"code","source":"src/sandbox/WorkspaceSnapshotService.ts","locator":"create; prepareStageParent","snapshot":null},{"kind":"code","source":"src/sandbox/DockerSandboxProvider.ts","locator":"DockerExecProcessExecutor.prepareInvocation and mapPath","snapshot":null}],"derived_from":[],"gap":null},{"id":"claim:phase-egress-default-deny","subject":"capability:sandboxed-cli-execution","relation":"constrained_by","object":"rule:phase-egress-allowlist","statement":"The network policy denies requests when a phase has no policy or a destination is not listed and emits sanitized block events; an adapter enforces the decision at the process boundary.","kind":"observation","status":"supported","evidence":[{"kind":"code","source":"src/sandbox/PhaseNetworkPolicy.ts","locator":"authorize; deny; emitBlock","snapshot":null},{"kind":"code","source":"src/sandbox/DockerSandboxProvider.ts","locator":"exec and phase network proxy setup","snapshot":null}],"derived_from":[],"gap":null},{"id":"claim:auth-separate-channel","subject":"capability:sandboxed-cli-execution","relation":"exposes","object":"contract:runner-scoped-auth-grant","statement":"The broker accepts only supported runner-specific allowlisted variables, excludes host-resource paths, and the Docker executor ignores invocation.env and supplies the broker grant separately.","kind":"observation","status":"supported","evidence":[{"kind":"code","source":"src/sandbox/SandboxAuthBroker.ts","locator":"prepare; SANDBOX_AUTH_ENVIRONMENT_KEYS; HOST_RESOURCE_ENV_KEYS","snapshot":null},{"kind":"code","source":"src/sandbox/DockerSandboxProvider.ts","locator":"DockerExecProcessExecutor.prepareInvocation and runnerAuthenticationEnvironment","snapshot":null}],"derived_from":[],"gap":null},{"id":"claim:grant-expiry-scope","subject":"contract:runner-scoped-auth-grant","relation":null,"object":null,"statement":"The broker validates grant expiry during preparation. The Docker executor checks expiry again before reading the grant environment for an invocation and rejects expired grants.","kind":"observation","status":"supported","evidence":[{"kind":"code","source":"src/sandbox/SandboxAuthBroker.ts","locator":"prepare; assertGrantCurrent","snapshot":null},{"kind":"code","source":"src/sandbox/DockerSandboxProvider.ts","locator":"DockerExecProcessExecutor.runnerAuthenticationEnvironment","snapshot":null},{"kind":"test_definition","source":"src/sandbox/__tests__/DockerSandboxProvider.test.ts","locator":"rechecks grant expiry between invocations without forwarding an expired grant","snapshot":null}],"derived_from":[],"gap":null},{"id":"claim:compatibility-probe-limit","subject":"contract:sandbox-runner-selection","relation":null,"object":null,"statement":"Image preflight verifies that the selected CLI binary and Node.js are discoverable; it does not establish compatibility with every vendor CLI flag or protocol used by the runner adapter.","kind":"observation","status":"supported","evidence":[{"kind":"code","source":"src/sandbox/DockerSandboxProvider.ts","locator":"verifyImage","snapshot":null},{"kind":"code","source":"src/agent-runner/AbstractCliRunner.ts","locator":"buildArgs and process executor invocation","snapshot":null}],"derived_from":[],"gap":null},{"id":"claim:phase-network-requirement","subject":"capability:sandboxed-cli-execution","relation":"constrained_by","object":"rule:phase-egress-allowlist","statement":"Network access is limited to explicit phase destinations and blocked requests are visible to the operator; management must not widen the allowlist autonomously.","kind":"requirement","status":"supported","evidence":[{"kind":"specification","source":"docs/SANDBOX-PBB.md","locator":"PBI05; Q05 and Q06","snapshot":null}],"derived_from":[],"gap":null},{"id":"claim:runner-auth-requirement","subject":"capability:sandboxed-cli-execution","relation":"exposes","object":"contract:runner-scoped-auth-grant","statement":"Sandbox authentication uses an explicit runner-scoped grant or isolated login and does not inherit the full host environment.","kind":"requirement","status":"supported","evidence":[{"kind":"specification","source":"docs/SANDBOX-PBB.md","locator":"PBI04 and PBI06; Q01, Q07, and Q15","snapshot":null}],"derived_from":[],"gap":null},{"id":"claim:default-host-application","subject":"capability:sandboxed-cli-execution","relation":null,"object":null,"statement":"The current run service creates a host-side delivery session for sandbox runs; an omitted mode resolves to auto, whose feature-transition path applies planned changes to the host. Process isolation therefore does not guarantee that the original tree remains unchanged after orchestration.","kind":"observation","status":"supported","evidence":[{"kind":"code","source":"src/cli/services/run-service.ts","locator":"cmdRun: SandboxFeatureDeliverySession.create with resolveSandboxDeliveryMode(parsed.sandboxDelivery)","snapshot":null},{"kind":"code","source":"src/sandbox/delivery/types.ts","locator":"resolveSandboxDeliveryMode returns auto when value is undefined","snapshot":null},{"kind":"code","source":"src/sandbox/delivery/SandboxFeatureDeliverySession.ts","locator":"transitionFeature auto branch calls AutoDeliveryService.apply","snapshot":null}],"derived_from":[],"gap":null}]}}
```

# Isolated Docker CLI Execution

Runs supported agent CLI processes inside a Docker container against a separate staged project workspace.

## OVERVIEW

The host coordinates orchestration while the selected CLI runs through a Docker-backed process executor. Each invocation stages one project from the current tree or a Git reference, filters excluded paths, and applies per-phase egress policy.

## FOLDER STRUCTURE
```text
src/
├── agent-runner/          # Common CLI process boundary and runner adapters
├── cli/                   # Command parsing and orchestration composition
└── sandbox/               # Docker preflight, staging, auth, and network policy
tests/
├── unit and integration/  # Port-level and provider behavior
└── e2e/integration/       # CLI sandbox scenarios
```

## MAIN CONCEPTS

- **Host orchestration**: The host coordinates the workflow and owns project control state.
- **Stage**: A separate workspace is created outside the selected project; the agent process receives mapped paths inside the container stage.
- **Runner grant**: Supported runner credentials enter through a runner-specific allowlist. The full host environment is not inherited.
- **Egress policy**: Missing phase policy or an unlisted destination is denied. Operators must configure explicit allowlists; the system does not widen them autonomously.

## HOW TO USE

### Prerequisites
1. Install and start Docker; sandbox mode does not install Docker for the operator.
2. Use one project per sandbox invocation and select a supported CLI runner.
3. Provide runner authentication through the supported isolated login or explicitly allowlisted grant.

### Steps
1. Review the host-side delivery limit below before selecting the `--sandbox` option.
2. Configure phase destinations explicitly where network access is needed.
3. Inspect retained execution state with `hrns sandbox status` when a run is pending.

## PARAMETERS / CONFIGURATIONS

| Name | Type | Required | Description | Default |
|---|---|---|---|---|
| `--sandbox` | boolean | No | Run the selected CLI through the Docker sandbox path. | false |
| `--sandbox-image` | string | No | Select a compatible Docker image. | configured/default image |
| `--sandbox-ref` | string | No | Stage a Git reference instead of the current tree. | current tree |
| `--sandbox-auth-env` | string | No | Name a supported runner credential variable for the isolated grant. | no inherited host credentials |
| `--sandbox-allow` | string | No | Add a phase destination in `phase=https://host[:port]` form; repeatable. | deny when no phase policy exists |

## DELIVERY BOUNDARY AND LIMITS

The CLI currently creates a sandbox delivery session for sandbox runs. When no delivery mode is supplied, `resolveSandboxDeliveryMode` selects `auto`, and the delivery session can apply changes to the host tree. This behavior is separate from process isolation and is not a safety guarantee of this guide. Do not rely on automatic delivery for concurrent or valuable working trees. Review host-side changes and recovery state before using any delivery option. See the [sandbox delivery guide](./SANDBOX_DELIVERY.md) for conflict handling and resume behavior.

The compatibility probe checks that the selected CLI and Node.js are present in the image, but it does not verify every vendor flag or protocol contract. The broker checks expiry during grant preparation. The executor checks it again before each invocation uses the grant environment. If the grant expires, provide current runner authorization before retrying.

## BEST PRACTICES

REQUIRED: Keep one project per sandbox invocation; the sandbox does not compose project networks.

REQUIRED: Configure only the phase destinations the workflow needs and inspect blocked attempts without broadening policy automatically.

REQUIRED: Treat CLI image discoverability as a preflight check, then validate vendor-specific CLI behavior against the installed runner contract.

PROHIBITED: Treat process isolation as proof that subsequent host-side delivery is safe.

PROHIBITED: Pass ambient host credentials or host configuration directories into the container.

## REFERENCES

- [**ARCHITECTURE.md**](../../adr/ARCHITECTURE.md): Sandbox modules follow the SDK's Ports and Adapters layers.
- [**TESTS.md**](../../adr/TESTS.md): Docker sandbox checks use isolated fixtures and provider boundaries.
- [**SDK_AGENT_RUNNER.md**](../agents/SDK_AGENT_RUNNER.md): Runner adapters and the optional process executor.
- [**SANDBOX_DELIVERY.md**](./SANDBOX_DELIVERY.md) covers conflicts and resume behavior.
- [**SANDBOX_MANAGEMENT.md**](./SANDBOX_MANAGEMENT.md): Status and inspection of retained sandbox runs.
