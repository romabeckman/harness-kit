---
doc_type: feature
domain: agent_runner
stack: [TypeScript, Node.js, cross-spawn, provider SDKs]
node_id: "feature:sdk_agent_runner"
tags: [agent-runner, opencode, cli, registry, sessions]
edges:
  - relation: implements
    target: "adr:architecture"
  - relation: tested_by
    target: "adr:tests"
  - relation: references
    target: "feature:sandbox_execution"
    read: optional
    when: "When changing the Docker-backed process executor or sandbox credential channel."
updated: 2026-12-12
---

```graph
{"node_id":"feature:sdk_agent_runner","domain":"agent_runner","implements":["adr:architecture"],"tested_by":["adr:tests"],"entrypoints":["src/agent-runner/IAgentRunner.ts"],"registration_files":["src/agent-runner/AgentRunnerRegistry.ts","src/agent-runner/AgentRunnerFactory.ts","src/index.ts"],"reference_files":["src/agent-runner/codex-cli/CodexCLIRunner.ts"],"code_files":["src/agent-runner/AbstractCliRunner.ts","src/agent-runner/AgentRunnerError.ts","src/agent-runner/CliRunnerProgress.ts","src/agent-runner/NullAgentRunner.ts","src/agent-runner/antigravity-cli/AntigravityCLIErase.ts","src/agent-runner/antigravity-cli/AntigravityCLIRunner.ts","src/agent-runner/claude-cli/ClaudeCLIErase.ts","src/agent-runner/claude-cli/ClaudeCLIRunner.ts","src/agent-runner/claude-sdk/AgentRunnerConfig.ts","src/agent-runner/claude-sdk/ClaudeSDKRunner.ts","src/agent-runner/codex-cli/CodexCLIErase.ts","src/agent-runner/copilot-cli/CopilotCLIErase.ts","src/agent-runner/copilot-cli/CopilotCLIRunner.ts","src/agent-runner/copilot-sdk/CopilotSDKRunner.ts","src/agent-runner/cursor-cli/CursorCLIRunner.ts","src/agent-runner/cursor-sdk/CursorSDKRunner.ts","src/agent-runner/erase/AbstractCLIErase.ts","src/agent-runner/erase/CLIEraseRegistry.ts","src/agent-runner/erase/NodeEraseFileSystem.ts","src/agent-runner/erase/manifest-utils.ts","src/agent-runner/erase/types.ts","src/agent-runner/kiro-cli/KiroCLIRunner.ts","src/agent-runner/opencode-cli/OpenCodeCLIErase.ts","src/agent-runner/opencode-cli/OpenCodeCliRunner.ts","src/agent-runner/types.ts","src/agent-runner/AgentNameFallback.ts","src/agent-runner/IAgentProcessExecutor.ts"],"test_files":["src/agent-runner/__tests__/AgentRunnerConfig.test.ts","src/agent-runner/__tests__/AgentRunnerError.test.ts","src/agent-runner/__tests__/AgentRunnerModular.test.ts","src/agent-runner/__tests__/AntigravityCLIErase.test.ts","src/agent-runner/__tests__/AntigravityCLIRunner.test.ts","src/agent-runner/__tests__/ClaudeAgentRunner.test.ts","src/agent-runner/__tests__/ClaudeCLIErase.test.ts","src/agent-runner/__tests__/ClaudeCLIRunner.test.ts","src/agent-runner/__tests__/CodexCLIErase.test.ts","src/agent-runner/__tests__/CodexCLIRunner.test.ts","src/agent-runner/__tests__/CopilotCLIErase.test.ts","src/agent-runner/__tests__/CopilotCLIRunner.test.ts","src/agent-runner/__tests__/CopilotRunner.test.ts","src/agent-runner/__tests__/CursorCLIRunner.test.ts","src/agent-runner/__tests__/CursorRunner.test.ts","src/agent-runner/__tests__/EnvFiltering.test.ts","src/agent-runner/__tests__/KiroCLIRunner.test.ts","src/agent-runner/__tests__/OpenCodeCLIErase.test.ts","src/agent-runner/__tests__/OpenCodeCLIRunner.test.ts","src/agent-runner/erase/__tests__/AbstractCLIErase.test.ts","tests/helpers/FakeAgentRunner.ts","tests/integration/t17-cursor-runner.test.ts","tests/integration/t18-antigravity-runner.test.ts","tests/unit/t03-agent-runner.test.ts","tests/unit/t11-copilot-runner.test.ts","tests/unit/t21-copilot-cli-runner.test.ts","tests/unit/t22-cursor-cli-runner.test.ts","tests/unit/t23-abstract-cli-runner.test.ts","tests/unit/t24-agent-invocation-service.test.ts","tests/unit/t25-cli-runner-progress.test.ts","src/agent-runner/__tests__/AgentNameFallback.test.ts","src/agent-runner/__tests__/SandboxedCliRunner.test.ts"],"knowledge":{"schema_version":1,"entities":[{"id":"capability:agent-runner-invocation","type":"capability","label":"Agent runner invocation","definition":"Provide a common asynchronous invocation boundary for agent implementations.","aliases":[]},{"id":"rule:agent-name-fallback","type":"rule","label":"Agent name fallback","definition":"Retry a rejected harness-kit agent name once using its local name.","aliases":[]},{"id":"contract:runner-safety-policy-block","type":"contract","label":"Runner safety policy block","definition":"A typed invocation failure indicating that the provider refused the request under its safeguards.","aliases":[]},{"id":"contract:agent-process-executor","type":"contract","label":"Agent process executor","definition":"Optional process execution adapter that prepares invocation context and executes a runner CLI.","aliases":[]}],"claims":[{"id":"claim:runner-interface-contract","subject":"capability:agent-runner-invocation","relation":null,"object":null,"statement":"The IAgentRunner interface defines the runner invocation boundary used by orchestrator services.","kind":"observation","status":"supported","evidence":[{"kind":"code","source":"src/agent-runner/IAgentRunner.ts","locator":"export interface IAgentRunner","snapshot":null}],"derived_from":[],"gap":null},{"id":"claim:agent-name-fallback","subject":"capability:agent-runner-invocation","relation":"constrained_by","object":"rule:agent-name-fallback","statement":"Runners that forward agent names first use the supplied agent name. If an error identifies that harness-kit-prefixed agent as unknown or not found, retry once without the prefix, preserving other invocation fields. Cancellation prevents the retry. Unrelated errors and the second failure propagate. Antigravity CLI uses its default agent and skips the agent-name retry.","kind":"observation","status":"supported","evidence":[{"kind":"code","source":"src/agent-runner/AgentNameFallback.ts","locator":"runWithAgentNameFallback","snapshot":null},{"kind":"code","source":"src/agent-runner/AbstractCliRunner.ts","locator":"run","snapshot":null},{"kind":"code","source":"src/agent-runner/claude-sdk/ClaudeSDKRunner.ts","locator":"run","snapshot":null},{"kind":"code","source":"src/agent-runner/antigravity-cli/AntigravityCLIRunner.ts","locator":"AntigravityCLIRunner.run","snapshot":null}],"derived_from":[],"gap":null},{"id":"claim:runner-safety-policy-block","subject":"capability:agent-runner-invocation","relation":"exposes","object":"contract:runner-safety-policy-block","statement":"Runners can signal a provider refusal with an AgentRunnerError carrying SAFETY_POLICY_BLOCKED. Codex classifies its cybersecurity refusal from structured errors on zero and non-zero exits.","kind":"observation","status":"supported","evidence":[{"kind":"code","source":"src/agent-runner/AgentRunnerError.ts","locator":"SAFETY_POLICY_BLOCKED","snapshot":null},{"kind":"code","source":"src/agent-runner/codex-cli/CodexCLIRunner.ts","locator":"checkParsed and checkFailedExit","snapshot":null}],"derived_from":[],"gap":null},{"id":"claim:sandbox-process-executor-hook","subject":"capability:agent-runner-invocation","relation":"exposes","object":"contract:agent-process-executor","statement":"AbstractCliRunner uses an optional processExecutor to prepare invocation paths and delegate process execution; sandbox mode supplies Docker-backed execution and separate runner authentication.","kind":"observation","status":"supported","evidence":[{"kind":"code","source":"src/agent-runner/AbstractCliRunner.ts","locator":"processExecutor.prepareInvocation and processExecutor.execute","snapshot":null},{"kind":"code","source":"src/agent-runner/IAgentProcessExecutor.ts","locator":"IAgentProcessExecutor interface","snapshot":null}],"derived_from":[],"gap":null}]}}
```

# SDK AGENT RUNNER
Provides vendor adapters behind `IAgentRunner`.

## OVERVIEW
Use `IAgentRunner` to isolate vendor clients. CLI adapters extend `AbstractCliRunner` and normalize output into `AgentOutput`.

## RUNNER COMPATIBILITY (2026-09-13)
Verify installed CLI help before changing flags. SDK runners and `NullAgentRunner` have no CLI help contract; Kiro does not discover session IDs from plain text.

| Runner group | Contract |
|---|---|
| Claude, Codex, Copilot, Cursor, OpenCode, Antigravity | Use registered CLI adapters with vendor-specific flags and normalized JSON/event output. |
| Kiro | Forward `--resume-id` when available; local binary compatibility remains unverified. |
| Anthropic, Copilot, Cursor SDKs | Use provider SDK credentials and return `AgentOutput`. |

## MAIN CONCEPTS
- **Strategy**: Each runner implements the same invocation and output contract.
- **Prompt transport**: `IAgentRunner.writePromptToStdin = false` keeps assembled prompts path-only, avoiding oversized positional spawn arguments.
- **Composition boundary**: `AgentRunnerRegistry` stores constructors; `AgentRunnerFactory` imports built-ins and creates validated instances.
- **OpenCode adapter**: Registers `Runner.OPENCODE_CLI` (`opencode-cli`) and isolates vendor flags and output events from domain types.
- **Session continuity**: Preserve an incoming session ID and replace it with a native `conversation_id`, `conversationId`, `session_id`, `sessionId`, or `thread_id` when output provides one.
- **QA routing**: Pass `--agent <runner>` to select the outer adapter; QA phase invocations use `agent: ''` and do not bind to a provider-specific sub-agent.
- **File handoff**: File-capable runners write planning, analysis, and reporting JSON under `docs/qa/`; tool-less SDK runners use response fallback.

## HOW TO RUN AGENTS
Install the vendor CLI and configure credentials. Select its type through `AgentRunnerFactory`; pass an `AgentInvocation` with prompt, workspace, model, and optional session.

A non-empty model is required for every built-in agent runner. Supply it through the runner configuration, the invocation, `--model`, or the applicable phase in `settings.json`. The SDK reports `MISSING_MODEL` before starting the provider when no model is available. OpenCode models must use the `provider/model` format.

## PARAMETERS / CONFIGURATIONS
| SDK value | OpenCode mapping | Description |
|---|---|---|
| `model` | `--model <provider/model>` | Select the provider/model pair. |
| `effort` | `--variant <value>` | Forward configured effort using OpenCode's variant option. |
| `agent` | `--agent <name>` | Select an OpenCode agent. |
| `session.id` | `--session <id>` | Continue an existing session. |
| `workspacePath` | `--dir <path>` | Set the working directory argument. |
| `additionalDirs` | not forwarded | Installed OpenCode contract has no additional-directory CLI flag; workspacePath remains the process working directory. |
| `prompt` | stdin | Avoid positional prompt arguments and preserve prompt length. |

REQUIRED: Expose `writePromptToStdin`; CLI adapters default to `false` and override it for stdin.

## OUTPUT AND FAILURE BOUNDARIES
- **Provider safety refusal**: Runners can throw `AgentRunnerError` with `SAFETY_POLICY_BLOCKED` and a user-facing message. Codex recognizes the cybersecurity refusal in structured failure events for both zero and non-zero exits.
- Runners that forward agent names try the supplied `harness-kit:<agent>` first. Only an unknown-agent or agent-not-found error naming that agent triggers one retry with `<agent>`. Preserve the skill, prompt, session, options, and caller invocation. Propagate cancellation, unrelated errors, and fallback failure.
- `AntigravityCLIRunner` uses the default `agy` agent so prompts can use its native `write_file` tool. It skips agent-name retries.
- Parse ANSI-clean JSON objects and JSON-lines events; extract response text, structured artefacts, usage, cost, and session identifiers.
- Emit text and tool progress from assistant, item, text, tool, and function-call events through `defaultProgress`.
- Translate missing binaries to `NETWORK_ERROR`, timeouts to `TIMEOUT`, non-zero exits to `API_ERROR`, and parsed agent failures to `API_ERROR`.
- Filter sensitive environment variables after merging process and invocation environments.

## BEST PRACTICES
REQUIRED: Register built-in runners at composition boundaries and resolve them through `AgentRunnerFactory`.
REQUIRED: Propagate `AbortSignal`, apply per-invocation or constructor timeout, and preserve session identifiers.
REQUIRED: Verify installed help before relying on vendor flags.
PROHIBITED: Expose vendor-specific types through `IAgentRunner`.
PROHIBITED: Pass ambient host credentials or host configuration directories to general CLI children.
ALLOWED: Sandbox execution may supply only a runner-specific allowlisted grant through `IAgentProcessExecutor`, separate from invocation.env and not persisted.

## DOCUMENT MAP
```mermaid
graph TD
    THIS["SDK Agent Runner Feature"] -->|implements| ARCH["Architecture ADR"]
    THIS -->|tested_by| TESTS["Tests ADR"]
    click ARCH "../../adr/ARCHITECTURE.md"
    click TESTS "../../adr/TESTS.md"
```

## REFERENCES
- [**AGENT-RUNNERS.md**](../../adr/AGENT-RUNNERS.md): Runner registration, adapter boundaries, and vendor-specific conventions.
- [**ARCHITECTURE.md**](../../adr/ARCHITECTURE.md): Ports, layers, composition boundaries, and integrations.
- [**TESTS.md**](../../adr/TESTS.md): Vitest commands and external-process test boundaries.
- [**ISOLATED_DOCKER_CLI_EXECUTION.md**](../sandbox/ISOLATED_DOCKER_CLI_EXECUTION.md): Docker-backed process execution and scoped auth.
