---
doc_type: feature
domain: sandbox_management
stack: [TypeScript, Node.js, Docker]
node_id: "feature:sandbox_management"
tags: [sandbox, management, recovery, docker]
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
    when: "When changing hrns sandbox command dispatch or options."
updated: 2026-12-12
---

```graph
{"node_id":"feature:sandbox_management","domain":"sandbox_management","implements":["adr:architecture"],"tested_by":["adr:tests"],"entrypoints":["src/cli/run.ts"],"registration_files":["src/cli/services/sandbox-management-service.ts"],"reference_files":["src/sandbox/management/SandboxResourceInventory.ts","src/sandbox/management/SandboxCleanService.ts"],"code_files":["src/cli/services/run-service.ts","src/cli/utils/constants.ts","src/sandbox/DockerSandboxProvider.ts","src/sandbox/management/DockerResourceInventory.ts","src/sandbox/management/ports.ts","src/sandbox/management/SandboxDiagnosticsService.ts","src/sandbox/management/SandboxLogRedactor.ts","src/sandbox/management/SandboxManagementService.ts","src/sandbox/management/SandboxNetworkEventStore.ts","src/sandbox/management/SandboxRebuildService.ts","src/sandbox/management/SandboxRecoveryInventory.ts","src/sandbox/management/types.ts","src/sandbox/PhaseNetworkPolicy.ts","src/sandbox/SandboxRunCoordinator.ts","src/sandbox/types.ts","src/sandbox/WorkspaceSnapshotService.ts"],"test_files":["src/cli/services/__tests__/sandbox-management-service.test.ts","src/sandbox/__tests__/DockerSandboxProvider.test.ts","src/sandbox/__tests__/WorkspaceSnapshotService.test.ts","src/sandbox/management/__tests__/DockerResourceInventory.test.ts","src/sandbox/management/__tests__/fixtures.ts","src/sandbox/management/__tests__/SandboxCleanService.test.ts","src/sandbox/management/__tests__/SandboxDiagnosticsService.test.ts","src/sandbox/management/__tests__/SandboxManagementService.test.ts","src/sandbox/management/__tests__/SandboxNetworkEventStore.test.ts","src/sandbox/management/__tests__/SandboxRebuildService.test.ts","src/sandbox/management/__tests__/SandboxRecoveryInventory.test.ts","src/sandbox/management/__tests__/SandboxResourceInventory.test.ts","src/sandbox/management/__tests__/SandboxStageMarker.test.ts","src/sandbox/management/__tests__/types.test.ts","tests/e2e/integration/cli-sandbox-management.test.ts"],"knowledge":{"schema_version":1,"entities":[{"id":"capability:sandbox-resource-management","type":"capability","label":"Sandbox resource management","definition":"Inventory, diagnose, rebuild, inspect, and clean managed sandbox runs and Docker resources for a project.","aliases":[]},{"id":"rule:verified-resource-ownership","type":"rule","label":"Verified resource ownership","definition":"Destructive management actions operate only on resources whose ownership is established by labels or a valid manifest.","aliases":[]},{"id":"rule:preserve-pending-work","type":"rule","label":"Preserve pending work","definition":"Pending stages and run state remain available unless a reviewed, exact cleanup plan is confirmed and ownership is verified.","aliases":[]},{"id":"contract:management-confirmation","type":"contract","label":"Management confirmation","definition":"Cleanup and destructive recreation require a preview bound to the selected project, run, and exact resources.","aliases":[]}],"claims":[{"id":"claim:management-requirement","subject":"capability:sandbox-resource-management","relation":"constrained_by","object":"rule:preserve-pending-work","statement":"Management supports status, diagnostics, logs, rebuild, and controlled cleanup while preserving pending work unless the operator confirms the exact affected resources.","kind":"requirement","status":"supported","evidence":[{"kind":"specification","source":"docs/SANDBOX-PBB.md","locator":"PBI20–23; Q08, Q17","snapshot":null}],"derived_from":[],"gap":null},{"id":"claim:manifest-resource-inventory","subject":"capability:sandbox-resource-management","relation":null,"object":null,"statement":"Inventory reconciles recovery manifests with Docker resources, reports verified unmatched resources as orphaned, and keeps ownership-unverified candidates in unknown state.","kind":"observation","status":"supported","evidence":[{"kind":"code","source":"src/sandbox/management/SandboxResourceInventory.ts","locator":"list; orphan-resource and ownership-unverified branches","snapshot":null},{"kind":"code","source":"src/sandbox/management/DockerResourceInventory.ts","locator":"list and ownership verification","snapshot":null}],"derived_from":[],"gap":null},{"id":"claim:exact-clean-plan","subject":"capability:sandbox-resource-management","relation":"constrained_by","object":"rule:verified-resource-ownership","statement":"Clean recomputes the preview under run locks, checks the exact confirmation token and plan digest, and revalidates ownership before removing Docker resources or managed stages.","kind":"observation","status":"supported","evidence":[{"kind":"code","source":"src/sandbox/management/SandboxCleanService.ts","locator":"execute","snapshot":null},{"kind":"code","source":"src/cli/services/sandbox-management-service.ts","locator":"clean preview and confirmation flow","snapshot":null}],"derived_from":[],"gap":null},{"id":"claim:pending-stage-preservation","subject":"capability:sandbox-resource-management","relation":"constrained_by","object":"rule:preserve-pending-work","statement":"Unmarked or otherwise unverified stages remain recoverable after their container is removed; cancellation preserves pending run IDs.","kind":"observation","status":"supported","evidence":[{"kind":"code","source":"src/sandbox/management/SandboxCleanService.ts","locator":"preservedRunIds and unverified-stage branch","snapshot":null},{"kind":"code","source":"src/sandbox/management/SandboxResourceInventory.ts","locator":"pendingWork summaries","snapshot":null}],"derived_from":[],"gap":null},{"id":"claim:bounded-redacted-diagnostics","subject":"capability:sandbox-resource-management","relation":null,"object":null,"statement":"Diagnostics return safe Docker, authentication, manifest, and network guidance; log output is limited to a bounded tail and redacts recognized credentials and secret-like lines.","kind":"observation","status":"supported","evidence":[{"kind":"code","source":"src/sandbox/management/SandboxDiagnosticsService.ts","locator":"diagnose; logs","snapshot":null},{"kind":"code","source":"src/sandbox/management/SandboxLogRedactor.ts","locator":"redact; MAX_LOG_LINE; MAX_TOTAL_CHARS","snapshot":null}],"derived_from":[],"gap":null},{"id":"claim:rebuild-stage-adoption-limit","subject":"capability:sandbox-resource-management","relation":null,"object":null,"statement":"Rebuild validates the retained stage before reconnecting. If adoption fails, it warns about pending work and asks the operator to restore the stage before retrying. Docker resources and recovery state are preserved.","kind":"observation","status":"supported","evidence":[{"kind":"code","source":"src/sandbox/management/SandboxRebuildService.ts","locator":"rebuild: stages.adopt failure","snapshot":null},{"kind":"test_definition","source":"src/sandbox/management/__tests__/SandboxRebuildService.test.ts","locator":"U12: warns about pending work when the saved stage cannot be adopted","snapshot":null}],"derived_from":[],"gap":null},{"id":"claim:confirmation-contract","subject":"capability:sandbox-resource-management","relation":"exposes","object":"contract:management-confirmation","statement":"Clean and missing-container rebuild operations return an exact plan and require its bound confirmation token before destructive execution.","kind":"observation","status":"supported","evidence":[{"kind":"code","source":"src/sandbox/management/SandboxCleanService.ts","locator":"preview; execute confirmationToken and plan digest checks","snapshot":null},{"kind":"code","source":"src/sandbox/management/SandboxRebuildService.ts","locator":"missing-container confirmation plan","snapshot":null}],"derived_from":[],"gap":null}]}}
```

# Sandbox Management

Provides project-scoped inspection, diagnosis, rebuild, log review, and cleanup for retained sandbox resources.

## OVERVIEW

The CLI reconciles run manifests with Docker containers, networks, and staged workspaces. Management can inspect existing recovery manifests without depending on successful work delivery. It classifies ownership before destructive operations and preserves pending work when ownership or confirmation is incomplete.

## FOLDER STRUCTURE
```text
src/
├── cli/                   # hrns sandbox dispatch and command handling
└── sandbox/
    ├── management/        # Inventory, diagnostics, rebuild, and cleanup services
    └── delivery/          # Existing run manifest and recovery store contracts
tests/
└── e2e/integration/       # CLI management scenarios with injected Docker behavior
```

## MAIN CONCEPTS

- **Recovery manifest**: A project-local record identifies a run, staged workspace, container, network, runner, and pending/completed state. Management can inspect existing manifests without requiring a successful work delivery.
- **Ownership state**: Verified resources are connected to a valid manifest or recognized owner labels. Verified resources without a matching manifest are reported as orphaned; unverified candidates remain unknown and read-only.
- **Confirmation plan**: Destructive cleanup is previewed against an exact project, run, and resource list; execution recomputes the plan and verifies ownership before removal.

## HOW TO MANAGE A RUN

### Prerequisites
1. Run commands from the project whose sandbox resources should be inspected.
2. Keep the run ID from the status or list output when selecting a retained run.

### Steps
1. Use `hrns sandbox list` to find managed and orphaned resources.
2. Use `hrns sandbox status --run <id>`, `diagnose`, or `logs` to inspect a specific run.
3. Use `rebuild` only for a valid pending run; review its confirmation plan if the container must be recreated.
4. Use `clean` to preview exact resources, then confirm only after reviewing the pending-work impact.

## PARAMETERS / CONFIGURATIONS

| Name | Type | Required | Description | Default |
|---|---|---|---|---|
| `list` | command | No | Show managed, orphaned, and unknown candidates. | Interactive menu |
| `status` | command | No | Inspect a run or project resource summary. | Interactive menu |
| `diagnose` | command | No | Show safe Docker, auth, manifest, and network diagnostics. | Interactive menu |
| `logs` | command | No | Show a bounded, redacted container log tail. | Interactive menu |
| `rebuild` | command | No | Reconnect or recreate a container for a valid pending run. | Interactive menu |
| `clean` | command | No | Preview exact resource removals and require confirmation. | Interactive menu |
| `--project` | path | No | Select a project root. | Current directory |
| `--run` | string | Conditional | Select the run for status, logs, rebuild, or scoped cleanup. | Prompt when interactive |
| `--confirm` | token | Conditional | Confirm the token shown for the current exact cleanup/rebuild plan. | No destructive action |

## LIMITS

A rebuild validates and adopts the retained stage before reconnecting or planning container recreation. If stage adoption fails, rebuild warns about pending work and stops before reconnecting or replacing Docker resources. Restore the saved stage and retry. The recreate confirmation plan is available once the stage validates and the container is missing. Unmatched resources with unverified ownership remain read-only. Log redaction covers recognized credential patterns and bounds output but is not a guarantee that arbitrary application output contains no secrets.

## BEST PRACTICES

REQUIRED: Inspect orphaned and unknown resources before cleanup; only verified ownership can authorize removal.

REQUIRED: Review the exact confirmation plan for pending work and resource IDs before supplying its token.

REQUIRED: Keep valid recovery manifests and pending stages available when work must be resumed.

PROHIBITED: Assume a container or stage is safe to delete from its name or prefix alone.

## REFERENCES

- [**ARCHITECTURE.md**](../../adr/ARCHITECTURE.md): Management services use injected ports and Docker adapters.
- [**TESTS.md**](../../adr/TESTS.md): Management unit and CLI E2E boundaries.
- [**ISOLATED_DOCKER_CLI_EXECUTION.md**](./ISOLATED_DOCKER_CLI_EXECUTION.md): Execution creates stages and Docker resources inspected here.
- [**SDK_CLI.md**](../cli/sdk_cli.md): Command dispatch and run options.
