---
doc_type: adr
domain: architecture
stack: [TypeScript 7.0.2, Node.js, Vitest 5.0.1, Docker]
node_id: "adr:architecture"
tags: [architecture, ports-and-adapters, state-machine, orchestrator]
edges:
  - relation: references
    target: "adr:tests"
updated: "2026-12-14"
---
# Project Architecture

## OVERVIEW
Use **Ports and Adapters** around a Chain-of-Responsibility orchestrator. TypeScript entrypoints drive phase handlers, filesystem state, agent runners, telemetry, CLI output, HTTP jobs, and independent QA.

## FOLDER STRUCTURE
Keep source under `src/`, test suites under `tests/`, and documentation under `docs/`.

### SOURCE LAYERS

```text
src/
+-- frontend/        # CLI and terminal UI
+-- downstream/      # Orchestration, QA, diagnose, telemetry, and HTTP adapters
+-- infrastructure/  # Agent runners, file state, settings, and filesystem adapters
+-- shared/          # JSON extraction, path/text helpers, and shared context
+-- index.ts         # Stable public facade

tests/               # Unit, integration, and isolated E2E suites
docker/              # Container workspace bootstrap
```

## LAYERS

- **Domain and orchestration**: Own phases, transitions, validation decisions, and state invariants.
- **Application**: Coordinate phase services and HTTP use cases through explicit interfaces.
- **Inbound adapters**: Accept CLI commands or HTTP requests and map input into application calls.
- **Outbound adapters**: Run agents, mutate files, manage queues, locks, auth, jobs, and telemetry.
- **Registration**: Use factories, registries, exports, and `ChainBuilder` as composition boundaries.

## MODULES

### CORE WORKFLOWS

| Module | Responsibility | Location |
|---|---|---|
| SDK core | Run optional PBB `REFINEMENT`, then `BOOTSTRAP`, `PLANNING`, `DEVELOPMENT`, `REVIEW`, `TRANSITION`, `MEMORY`, and `DEPLOY`; handle `CASCADE_BLOCKED` and `HALTED`. | [SDK_CORE.md](../feature/orchestration/SDK_CORE.md) |
| Agent runners | Register CLI and SDK strategies behind `IAgentRunner`. | [SDK_AGENT_RUNNER.md](../feature/agents/SDK_AGENT_RUNNER.md) |
| File state | Parse and atomically mutate Markdown and JSON project state. | [SDK_STATE.md](../feature/orchestration/SDK_STATE.md) |
| Steering | Validate free-text directives and apply rule, rollback, or score actions. | [SDK_STEERING.md](../feature/orchestration/SDK_STEERING.md) |
| Settings | Resolve runner defaults and per-phase overrides. | [SDK_SETTINGS.md](../feature/orchestration/SDK_SETTINGS.md) |
| Diagnose | Process pending sessions, trace execution, and trigger meta-harness optimization. | [SDK_DIAGNOSE.md](../feature/agents/SDK_DIAGNOSE.md) |
| CLI | Parse `hrns` commands and coordinate interactive execution. | [SDK_CLI.md](../feature/cli/../cli/sdk_cli.md) |

### SUPPORTING MODULES

| Project history erasure | Discover and safely delete agent-generated runtime history for Claude Code, Codex, Copilot, Antigravity, and OpenCode via `hrns erase`. | [SDK_PROJECT_HISTORY_ERASURE.md](../feature/agents/SDK_PROJECT_HISTORY_ERASURE.md) |
| HTTP server (beta) | Expose non-interactive orchestration, settings, telemetry, reports, and health endpoints. | [HTTP_SERVER.md](../feature/server/HTTP_SERVER.md) |
| Terminal UI | Render banners, progress, and ANSI output. | [SDK_TERMINAL_UI.md](../feature/terminal/SDK_TERMINAL_UI.md) |
| Package | Define public exports and npm build output. | [SDK_PACKAGE.md](../feature/package/SDK_PACKAGE.md) |
| QA tester | Plan, validate, execute, and report runtime acceptance scenarios. | [QA_TESTER.md](../feature/qa/QA_TESTER.md) |

## PATTERNS

### REQUIRED

REQUIRED: Inject ports through constructors or orchestrator options.
REQUIRED: Register runner strategies with `AgentRunnerRegistry`; instantiate them with `AgentRunnerFactory`.
REQUIRED: Propagate `AbortSignal` into child processes and SDK requests.
REQUIRED: Mutate persistent state through `IFileStateManager` using atomic temporary-file replacement.
REQUIRED: Keep product state, telemetry, and TDD report replacement on the shared atomic writer; enable the Windows copy fallback only for file-state operations that already require it.
REQUIRED: Keep `dist/cli/run.js` and `dist/server/index.js` as generated compatibility entries for the CLI and HTTP server.
REQUIRED: Read and write all JSON files as UTF-8 without a byte order mark (BOM); strip a leading `\uFEFF` when reading agent-written or external files (`PhaseFileUtils.readTddOutput`, `TddOutputService`, `ScopeReviewBatch`) because `JSON.parse` fails on `\uFEFF` and line-prefix checks miss line 1 when a UTF-8 BOM precedes it.
REQUIRED: Validate changes in order: `npm install`, lint, build, typecheck, then tests.
REQUIRED: Track agent sessions across phases as described in [AGENT-SESSIONS.md](./AGENT-SESSIONS.md).
REQUIRED: Select the outer agent runner explicitly for QA; keep QA phase decisions independent of provider-specific sub-agents.

### PROHIBITED

PROHIBITED: Import concrete agent runners into orchestration decisions.
PROHIBITED: Put HTTP transport logic inside use cases.
PROHIBITED: Bypass state adapters with direct writes from phase handlers.
PROHIBITED: Emit a UTF-8 BOM (`\uFEFF`) when writing JSON or text state artifacts, which breaks direct `JSON.parse` readers (such as `BootstrapConfigParser`) and line-start parsers.

### REGISTRATION EXAMPLE

<code_patterns>

```typescript
// # CORRECT: register an adapter at the composition boundary
AgentRunnerRegistry.register({ type: 'custom-runner', constructor: CustomRunner })

// # WRONG: bind orchestration logic to a concrete adapter
const runner = new ClaudeCLIRunner()
```

</code_patterns>

## INTEGRATIONS

| External Service / Component | Purpose | Connection / Authentication Method |
|---|---|---|
| Agent CLIs | Execute local agent processes | Spawned commands with filtered environment and abort handling |
| Anthropic, Copilot, Cursor SDKs | Execute API-backed agents | Provider SDK credentials from environment |
| Git | Prepare and synchronize isolated workspaces | Local CLI, configured remote credentials, and worktrees |
| Filesystem | Persist product state and telemetry | Node.js filesystem APIs with atomic rename |
| HTTP clients | Submit and monitor daemon jobs | Configurable no-auth, Basic, Bearer, JWT, or HMAC strategy |

## REFERENCES

- [**README.md**](../README.md): Main documentation index.
- [**TESTS.md**](TESTS.md): Validation order, test tooling, and suite boundaries.
