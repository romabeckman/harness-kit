---
doc_type: feature
domain: settings
stack: [TypeScript, Node.js]
node_id: "feature:sdk_settings"
tags: [settings, schema, config, defaults]
edges:
  - relation: implements
    target: "adr:architecture"
  - relation: tested_by
    target: "adr:tests"
updated: "2026-12-14"
---

```graph
{"node_id":"feature:sdk_settings","domain":"settings","implements":["adr:architecture"],"tested_by":["adr:tests"],"entrypoints":["src/infrastructure/settings/HarnessSettings.ts"],"registration_files":[],"reference_files":["src/infrastructure/settings/DefaultSettings.ts"],"code_files":["src/infrastructure/settings/SettingsSchema.ts","src/downstream/orchestrator/services/AgentInvocationService.ts"],"test_files":["tests/unit/t16-settings.test.ts","tests/unit/t17-orchestrator-settings.test.ts","tests/unit/t28-harness-settings.test.ts","src/infrastructure/agent-runner/__tests__/AgentRunnerConfig.test.ts","src/infrastructure/agent-runner/__tests__/AntigravityCLIRunner.test.ts","src/downstream/orchestrator/services/__tests__/AgentInvocationService.test.ts"],"knowledge":{"schema_version":1,"entities":[{"id":"capability:phase-settings-resolution","type":"capability","label":"Phase settings resolution","definition":"Resolve effective configuration for a runner and orchestration phase.","aliases":[]},{"id":"rule:default-phase-timeout","type":"rule","label":"Default phase timeout","definition":"Use the default per-invocation timeout when no explicit or configured timeout exists.","aliases":[]}],"claims":[{"id":"claim:settings-precedence","subject":"capability:phase-settings-resolution","relation":null,"object":null,"statement":"HarnessSettings.resolve accepts runner type and phase key and resolves the corresponding phase settings.","kind":"observation","status":"supported","evidence":[{"kind":"code","source":"src/infrastructure/settings/HarnessSettings.ts","locator":"resolve(runnerType, phaseKey)","snapshot":null}],"derived_from":[],"gap":null},{"id":"claim:default-phase-timeout","subject":"capability:phase-settings-resolution","relation":"constrained_by","object":"rule:default-phase-timeout","statement":"DEFAULT_PHASE_TIMEOUT_MS is 3,600,000 ms (one hour); default runner settings and AgentInvocationService use it when neither invocation config nor settings define a timeout.","kind":"observation","status":"supported","evidence":[{"kind":"code","source":"src/infrastructure/settings/DefaultSettings.ts","locator":"DEFAULT_PHASE_TIMEOUT_MS and DEFAULT_SETTINGS runner timeoutMs fields","snapshot":null},{"kind":"code","source":"src/downstream/orchestrator/services/AgentInvocationService.ts","locator":"invokeAgent timeout resolution fallback after config and settings lookup","snapshot":null}],"derived_from":[],"gap":null}]}}
```

# SDK SETTINGS
Configure models and effort parameters per orchestration phase and agent runner.

## OVERVIEW
The settings module manages default and project-level configurations. It provides mechanisms to override global settings based on the runner type and specific execution phase.

When invocation and settings provide no timeout, the default is **3,600,000 ms (one hour)**.

For agent execution, a non-negative timeout from settings takes precedence over the orchestrator's timeout. A phase timeout takes precedence over the runner timeout in settings. If the setting is absent or negative, the runner's configured timeout applies; zero disables the SDK's timeout timer. QA phases follow the same settings resolution.

## FOLDER STRUCTURE
<folder_structure>
```
sdk/src/infrastructure/settings/
├── SettingsSchema.ts     # Schema and types for Settings Map
├── DefaultSettings.ts    # Complete out-of-the-box configurations
└── HarnessSettings.ts    # Settings loader, merger, and resolver
```
</folder_structure>

## HOW TO CONFIGURE SETTINGS

### Prerequisites
1. Ensure the SDK is initialized.
2. Locate the global or project-level `.harness-kit/settings.json` file.

### Steps
1. Open `settings.json`.
2. Add configurations keyed by agent runner type and phase.

<code_example>
# CORRECT: Valid settings schema structure
{
  "claude-cli": {
    "phases": {
      "bootstrap": { "model": "claude-sonnet-4-6", "effort": "high" }
    }
  }
}

# WRONG: Missing agent runner top-level key
{
  "phases": {
    "bootstrap": { "model": "claude-sonnet-4-6" }
  }
}
</code_example>

## BEST PRACTICES
REQUIRED: Use valid phase keys (`bootstrap`, `planning`, `implementation`, `review_tl`, `review_adv`, `memory`, `diagnose`, `qa_planning`, `qa_analysis`, `qa_reporting`).
REQUIRED: Resolve settings using the precedence order: Project > Global > Internal Defaults.
REQUIRED: Use `qa_planning`, `qa_analysis`, and `qa_reporting` for QA phases. CLI `--model` and `--effort` values override phase settings.

## DOCUMENT MAP

```mermaid
graph TD
    THIS["SDK Settings Feature"] -->|implements| ARCH["Architecture ADR"]
    THIS -->|tested_by| TESTS["Tests ADR"]
    click ARCH "../../adr/ARCHITECTURE.md"
    click TESTS "../../adr/TESTS.md"
```

## REFERENCES
- [**ARCHITECTURE.md**](../../adr/ARCHITECTURE.md): Structural details and registry patterns.
