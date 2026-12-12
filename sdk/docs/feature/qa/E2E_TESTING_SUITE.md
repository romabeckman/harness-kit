---
doc_type: feature
domain: e2e_testing
stack: [TypeScript, Node.js, Vitest 5.1.0]
node_id: "feature:e2e_testing_suite"
tags: [testing, e2e, sandbox, vitest]
edges:
  - relation: implements
    target: "adr:architecture"
  - relation: tested_by
    target: "adr:tests"
  - relation: references
    target: "feature:sandbox_execution"
    read: optional
    when: "When changing Docker-backed execution integration scenarios."
  - relation: references
    target: "feature:sandbox_configuration"
    read: optional
    when: "When changing image provisioning or manifest-based configuration tests."
  - relation: references
    target: "feature:sandbox_management"
    read: optional
    when: "When changing sandbox management CLI fixtures or recovery scenarios."
updated: 2026-12-12
---

```graph
{"node_id":"feature:e2e_testing_suite","domain":"e2e_testing","implements":["adr:architecture"],"tested_by":["adr:tests"],"entrypoints":["vitest.e2e.config.ts"],"registration_files":[],"reference_files":["tests/e2e/scenarios/02-full-orchestration-cycle.test.ts"],"code_files":["tests/e2e/helpers/AssertionHelpers.ts","tests/e2e/helpers/CliRunner.ts","tests/e2e/helpers/MockAgentCli.ts","tests/e2e/helpers/OrchestrationStateValidator.ts","tests/e2e/helpers/SandboxEnvironment.ts","tests/e2e/vitest.e2e.config.ts","tests/helpers/SandboxFixture.ts"],"test_files":["tests/e2e/helpers/AssertionHelpers.test.ts","tests/e2e/helpers/MockAgentCli.test.ts","tests/e2e/helpers/OrchestrationStateValidator.test.ts","tests/e2e/helpers/SandboxEnvironment.test.ts","tests/e2e/integration/cli-sandbox.test.ts","tests/e2e/integration/cli-sandbox-configuration.test.ts","tests/e2e/integration/cli-sandbox-management.test.ts","tests/e2e/integration/sandbox-execution.test.ts","tests/e2e/scenarios/01-init-and-bootstrap.test.ts","tests/e2e/scenarios/03-session-resume-and-steering.test.ts","tests/e2e/scenarios/04-multi-project-readonly-steering.test.ts","tests/e2e/scenarios/05-report-dashboard-and-telemetry.test.ts","tests/e2e/scenarios/06-quota-exceeded-and-halt-recovery.test.ts","tests/e2e/scenarios/07-http-server-daemon.test.ts","tests/unit/t32-e2e-ci-pipeline-integration.test.ts"],"knowledge":{"schema_version":1,"entities":[{"id":"capability:e2e-suite-selection","type":"capability","label":"E2E suite selection","definition":"Configure Vitest to select end-to-end test files and run them serially with bounded timeouts.","aliases":[]},{"id":"contract:sandbox-test-fixtures","type":"contract","label":"Sandbox test fixtures","definition":"Use disposable synthetic Docker images and fake CLIs for execution/configuration integration; inject Docker command doubles for management CLI scenarios.","aliases":[]}],"claims":[{"id":"claim:e2e-runner-configuration","subject":"capability:e2e-suite-selection","relation":null,"object":null,"statement":"The E2E Vitest configuration includes tests/e2e/**/*.test.ts, disables file parallelism, and sets test and hook timeouts to 30000 ms.","kind":"observation","status":"supported","evidence":[{"kind":"configuration","source":"tests/e2e/vitest.e2e.config.ts","locator":"test.include, fileParallelism, testTimeout, and hookTimeout","snapshot":null}],"derived_from":[],"gap":null},{"id":"claim:sandbox-test-boundary","subject":"capability:e2e-suite-selection","relation":"exposes","object":"contract:sandbox-test-fixtures","statement":"Docker-backed sandbox execution and configuration scenarios use synthetic local images and skip when Docker is unavailable; management scenarios inject a Docker command test double.","kind":"observation","status":"supported","evidence":[{"kind":"test_definition","source":"tests/helpers/SandboxFixture.ts","locator":"isDockerEngineReady; createSandboxFixture; createSandboxConfigurationFixture","snapshot":null},{"kind":"test_definition","source":"tests/e2e/integration/cli-sandbox-management.test.ts","locator":"FixtureDocker implements IDockerCommandRunner","snapshot":null},{"kind":"test_definition","source":"tests/e2e/integration/sandbox-execution.test.ts","locator":"Docker readiness skip","snapshot":null}],"derived_from":[],"gap":null},{"id":"claim:resume-fixture-contract","subject":"capability:e2e-suite-selection","relation":null,"object":null,"statement":"The development-resume scenarios use the seven-column task format. The multi-project mock writes the active feature report during development. The HTTP resume scenario verifies that the new job retains its original agent and that an agent override is rejected.","kind":"observation","status":"supported","evidence":[{"kind":"test_definition","source":"tests/e2e/scenarios/03-session-resume-and-steering.test.ts","locator":"devState","snapshot":null},{"kind":"test_definition","source":"tests/e2e/scenarios/04-multi-project-readonly-steering.test.ts","locator":"devState; developmentReport","snapshot":null},{"kind":"test_definition","source":"tests/e2e/scenarios/06-quota-exceeded-and-halt-recovery.test.ts","locator":"devState","snapshot":null},{"kind":"test_definition","source":"tests/e2e/scenarios/07-http-server-daemon.test.ts","locator":"Resuming Failed or Stopped Job","snapshot":null}],"derived_from":[],"gap":null}]}}
```

# END-TO-END (E2E) TESTING SUITE
Provides an end-to-end integration and CLI test suite validating the complete Harness Kit SDK orchestrator lifecycle.

## OVERVIEW
The E2E testing suite executes non-interactive scenarios against compiled CLI binaries (`dist/cli/run.js`). Use Vitest 5 with dedicated configuration to verify state transitions and safety constraints.

## FOLDER STRUCTURE
<folder_structure>
```
tests/e2e/
├── helpers/                     # Sandbox, CLI, and assertion infrastructure
├── integration/                 # Compiled CLI sandbox integration
├── scenarios/                   # Full lifecycle and daemon scenarios
└── vitest.e2e.config.ts         # Alternate path-aware test configuration
```
</folder_structure>

## E2E SCENARIOS & COMPONENTS

### Scenario Infrastructure
- **`SandboxEnvironment`**: Spawns isolated execution environments in temporary system directories.
- **`MockAgentCli`** returns predefined TDD responses. Its `developmentReport` fixture writes a fresh report during invocation for the specified project, domain, and feature.
- **`AssertionHelpers`**: Asserts atomic state file integrity.

## HOW TO RUN E2E TESTS

### Prerequisites
1. Compile SDK CLI build (`dist/cli/run.js` must exist via `npm run build`).
2. Install Vitest in Node.js environment.

### Steps
1. Navigate to the project root.
2. Execute the test runner command.

<code_example>
# CORRECT: Running E2E suite after building the binary
rtk npm run build && rtk npm run test:e2e

# WRONG: Running E2E suite on uncompiled source code
rtk npm run test:e2e
</code_example>

## PARAMETERS / CONFIGURATIONS

| Name | Type | Required | Description | Default |
|------|------|----------|-------------|---------|
| testTimeout | int | Yes | Timeout in milliseconds for long-running E2E CLI processes | 30000 |
| include | string[] | Yes | Glob pattern for E2E tests | `['tests/e2e/**/*.test.ts']` |

## BEST PRACTICES
REQUIRED: Seed workflow resumes with the current seven-column development task format. Generate a fresh TDD report during the mock development invocation when the scenario needs a report. Send only supported overrides when testing HTTP job resume.

REQUIRED: Clean up sandbox directories after test completion using hooks.
REQUIRED: Execute CLI processes against compiled output rather than source TS files.
REQUIRED: Use only synthetic credentials and disposable local images in Docker sandbox scenarios; management tests should inject a Docker command test double.
PROHIBITED: Modifying workspace root source or production configuration during E2E test execution.

## DOCUMENT MAP

```mermaid
graph TD
    THIS["E2E Testing Suite Feature"] -->|implements| ARCH["Architecture ADR"]
    THIS -->|tested_by| TESTS["Tests ADR"]
    click ARCH "../../adr/ARCHITECTURE.md"
    click TESTS "../../adr/TESTS.md"
```

## REFERENCES
- [**ARCHITECTURE.md**](../../adr/ARCHITECTURE.md): Core architectural layers and CLI runner patterns.
- [**TESTS.md**](../../adr/TESTS.md): Test strategies, tooling, and execution standards.
- [**SDK_CLI.md**](../cli/sdk_cli.md): CLI command flag definitions and interactive wizard specifications.
- [**ISOLATED_DOCKER_CLI_EXECUTION.md**](../sandbox/ISOLATED_DOCKER_CLI_EXECUTION.md): Execution integration boundary.
- [**SANDBOX_AUTOCONFIGURATION.md**](../sandbox/SANDBOX_AUTOCONFIGURATION.md): Image preparation test boundary.
- [**SANDBOX_MANAGEMENT.md**](../sandbox/SANDBOX_MANAGEMENT.md): Management test and recovery boundary.
