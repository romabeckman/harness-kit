# Project Documentation

Index of project documentation for **harness-kit SDK**. Use links below to navigate the documents and graph.

## Documentation Index

| Document | Description | Reading |
|---|---|---|
| [**DIAGNOSE-GUIDE.md**](./DIAGNOSE-GUIDE.md) | Public guide to trace diagnosis and Project Dreaming episode analysis. | Recommended |
| [**.digest.md**](./.digest.md) | Machine-readable project orientation. | **Mandatory** |
| [**.graph.json**](./.graph.json) | Complete document list, tags, and relations. | **Mandatory** |
| [**ARCHITECTURE.md**](./adr/ARCHITECTURE.md) | Project architecture baseline. | **Mandatory** |
| [**TESTS.md**](./adr/TESTS.md) | Testing tools and strategy baseline. | **Mandatory** |
| [**intent.md**](./business/intent.md) | SDK purpose, business objectives, and decision guidance. | **Mandatory** |
| [**AGENT-RUNNERS.md**](./adr/AGENT-RUNNERS.md) | Runner registration and adapter decisions. | Optional |
| [**AGENT-SESSIONS.md**](./adr/AGENT-SESSIONS.md) | Agent session reuse and lifecycle. | Optional |
| [**STATE-PERSISTENCE.md**](./adr/STATE-PERSISTENCE.md) | Product state persistence decisions. | Optional |
| [**STEERING.md**](./adr/STEERING.md) | Runtime steering and rollback decisions. | Optional |
| [**TELEMETRY.md**](./adr/TELEMETRY.md) | Token ledger and cost reporting decisions. | Optional |
| [**E2E_TESTING_SUITE.md**](./feature/qa/E2E_TESTING_SUITE.md) | Isolated end-to-end test suite guide. | Optional |
| [**HTTP_SERVER.md**](./feature/server/HTTP_SERVER.md) | HTTP daemon adapter guide (beta). | Optional |
| [**SDK_AGENT_RUNNER.md**](./feature/agents/SDK_AGENT_RUNNER.md) | Agent runner adapters and session handling. | Optional |
| [**SDK_CLI.md**](./feature/cli/sdk_cli.md) | CLI commands and run options. | Optional |
| [**ISOLATED_DOCKER_CLI_EXECUTION.md**](./feature/sandbox/ISOLATED_DOCKER_CLI_EXECUTION.md) | Docker CLI execution, auth, egress, and host-side limits. | Optional |
| [**SANDBOX_AUTOCONFIGURATION.md**](./feature/sandbox/SANDBOX_AUTOCONFIGURATION.md) | Manifest-based configuration and image preparation. | Optional |
| [**SANDBOX_DELIVERY.md**](./feature/sandbox/SANDBOX_DELIVERY.md) | Host-side delivery, conflicts, and resume. | Optional |
| [**SANDBOX_MANAGEMENT.md**](./feature/sandbox/SANDBOX_MANAGEMENT.md) | Sandbox inventory, diagnostics, rebuild, and cleanup. | Optional |
| [**SDK_CORE.md**](./feature/orchestration/SDK_CORE.md) | Orchestrator lifecycle and phase invariants. | Optional |
| [**SDK_REFINEMENT.md**](./feature/orchestration/SDK_REFINEMENT.md) | Refinement questions, PBB validation, and publication. | Optional |
| [**SDK_DIAGNOSE.md**](./feature/agents/SDK_DIAGNOSE.md) | Diagnosis sessions and candidate workflows. | Optional |
| [**SDK_PACKAGE.md**](./feature/package/SDK_PACKAGE.md) | Published package exports and files. | Optional |
| [**SDK_PROJECT_HISTORY_ERASURE.md**](./feature/agents/SDK_PROJECT_HISTORY_ERASURE.md) | Safe discovery and removal of agent runtime history. | Optional |
| [**SDK_SETTINGS.md**](./feature/orchestration/SDK_SETTINGS.md) | Runner and phase settings. | Optional |
| [**SDK_STATE.md**](./feature/orchestration/SDK_STATE.md) | Backlog, task, and decision state mutations. | Optional |
| [**SDK_STEERING.md**](./feature/orchestration/SDK_STEERING.md) | Steering actions and phase rollback behavior. | Optional |
| [**SDK_TERMINAL_UI.md**](./feature/terminal/SDK_TERMINAL_UI.md) | Terminal formatting and progress display. | Optional |
| [**QA_TESTER.md**](./feature/qa/QA_TESTER.md) | Runtime QA planning, drivers, and evidence. | Optional |

## Recommended Reading Order

If an exact path is supplied, read it directly. Otherwise use this order:

1. **.digest.md** for fast project orientation.
2. **.graph.json** for document routing and one-hop relations.
3. **ARCHITECTURE.md** and **TESTS.md** for baseline decisions.
4. **intent.md** for the SDK's purpose and business objectives.
5. Selected ADR or feature documents for task-specific context.
