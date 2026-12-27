---
doc_type: feature
domain: state
stack: [TypeScript, Node.js]
node_id: "feature:sdk_state"
tags: [state, file-state, mutations, markdown]
edges:
  - relation: implements
    target: "adr:architecture"
  - relation: tested_by
    target: "adr:tests"
updated: "2026-12-14"
---

```graph
{"node_id":"feature:sdk_state","domain":"state","implements":["adr:architecture"],"tested_by":["adr:tests"],"entrypoints":["src/infrastructure/file-state/FileStateManager.ts"],"registration_files":[],"reference_files":["src/infrastructure/file-state/parsers/BacklogParser.ts"],"code_files":["src/infrastructure/file-state/parsers/BootstrapConfigParser.ts","src/infrastructure/file-state/parsers/DevStateParser.ts","src/infrastructure/file-state/types.ts"],"test_files":["src/infrastructure/file-state/__tests__/blockDependents.test.ts","src/infrastructure/file-state/parsers/__tests__/BacklogParser.test.ts","tests/integration/FileStateSteering.test.ts","tests/integration/t07-file-state-manager.test.ts","tests/integration/t16-file-state-f002.test.ts","tests/unit/t06-parsers.test.ts","tests/unit/t27-bootstrap-config-parser.test.ts"],"knowledge":{"schema_version":1,"entities":[{"id":"capability:file-backed-project-state","type":"capability","label":"File-backed project state","definition":"Read and mutate orchestration project state stored in files.","aliases":[]},{"id":"rule:atomic-state-replacement","type":"rule","label":"Atomic state replacement","definition":"Replace state files through a temporary file and rename to avoid partially written content.","aliases":[]},{"id":"contract:backlog-markdown","type":"contract","label":"Backlog Markdown","definition":"The feature table stored in BACKLOG.md and read by the orchestrator.","aliases":[]}],"claims":[{"id":"claim:file-state-atomic-writes","subject":"capability:file-backed-project-state","relation":"constrained_by","object":"rule:atomic-state-replacement","statement":"FileStateManager routes state mutations through atomicWrite, which writes a temporary path and renames it to the target path.","kind":"observation","status":"supported","evidence":[{"kind":"code","source":"src/infrastructure/file-state/FileStateManager.ts","locator":"atomicWrite helper and FileStateManager mutation calls","snapshot":null}],"derived_from":[],"gap":null},{"id":"claim:backlog-objectives-layout","subject":"capability:file-backed-project-state","relation":"exposes","object":"contract:backlog-markdown","statement":"New files have Objectives immediately after Title. The Bootstrap prompt requests the same layout and asks for one line of approved observable behavior and expected outcome per feature. The parser reads either layout and Planning uses populated objectives.","kind":"observation","status":"supported","evidence":[{"kind":"code","source":"src/infrastructure/file-state/FileStateManager.ts","locator":"defaultContent: BACKLOG.md","snapshot":null},{"kind":"code","source":"src/downstream/orchestrator/prompts/bootstrap/backlog.md","locator":"OUTPUT FORMAT and COLUMN RULES","snapshot":null},{"kind":"code","source":"src/infrastructure/file-state/parsers/BacklogParser.ts","locator":"objectivesOffset and parse","snapshot":null},{"kind":"code","source":"src/downstream/orchestrator/services/PlanningPromptService.ts","locator":"buildPlanningPrompt: objectives","snapshot":null}],"derived_from":[],"gap":null},{"id":"claim:scope-review-legacy-objectives","subject":"contract:backlog-markdown","relation":null,"object":null,"statement":"When Scope Review publishes a corrective batch to a legacy backlog without Objectives, it inserts the column after Title, leaves existing objective cells empty, and writes the objectives of the new features.","kind":"observation","status":"supported","evidence":[{"kind":"code","source":"src/downstream/orchestrator/services/ScopeReviewBatch.ts","locator":"buildScopeReviewBacklog: corrective rows, objectivesOffset guard and table insertion","snapshot":null}],"derived_from":[],"gap":null}]}}
```

# SDK STATE
Extends `FileStateManager` with high-level state mutation and query methods required by the orchestrator loop.

## OVERVIEW
The `sdk_state` module provides state mutations for tracking features, tasks, decisions, and reworks on disk. All methods operate on markdown files and follow strict idempotency and atomicity rules.

New `BACKLOG.md` tables place `Objectives` immediately after `Title`. Bootstrap requests one line per feature describing the approved observable behavior and expected outcome. Planning uses populated objectives to develop acceptance scenarios. The SDK reads older tables without this column. When Scope Review publishes a corrective batch to a legacy table, it adds the column, leaves existing objective cells empty, and fills the objectives for the new features.

The backlog parser treats `-`, empty cells, and `None` as no dependencies. This keeps root features executable when bootstrap follows its documented dependency marker.

Dependency cascade writes `BLOCKED` to both the affected backlog features and all of their task rows, keeping feature and task state aligned.

## FOLDER STRUCTURE
<folder_structure>
```
sdk/src/infrastructure/file-state/
├── FileStateManager.ts     # Implementation of state methods
├── types.ts                # Interfaces like DecisionEntry
└── parsers/
    ├── BacklogParser.ts    # Strips markdown wrapping from IDs
    └── DevStateParser.ts   # Parses development state tables
```
</folder_structure>

## HOW TO USE FILE STATE MUTATIONS

### Prerequisites
1. Instantiate a `FileStateManager`.
2. Ensure you have the `IFileStateManager` port accessible.

### Steps
1. Call `updateFeatureStatus()` to modify status.
2. Call `appendDecision()` to log architectural decisions.

<code_example>
# CORRECT: Logging a decision specific to a feature
await fileStateManager.appendDecision({
  featureId: "F001",
  decision: "Use atomic writes"
});

# WRONG: Providing poorly formatted decision strings
await fileStateManager.appendDecision({
  featureId: "F001",
  decision: "Use atomic writes | because" // Pipe chars must be escaped by the parser
});
</code_example>

## BEST PRACTICES
REQUIRED: Call `resetTasksForRetry(featureId)` before re-entering DEVELOPMENT.
REQUIRED: Pass `DecisionEntry` with `featureId` set to the active feature ID.
PROHIBITED: Calling `incrementReworks` more than once per validation failure.

## DOCUMENT MAP

```mermaid
graph TD
    THIS["SDK State Feature"] -->|implements| ARCH["Architecture ADR"]
    THIS -->|tested_by| TESTS["Tests ADR"]
    click ARCH "../../adr/ARCHITECTURE.md"
    click TESTS "../../adr/TESTS.md"
```

## REFERENCES
- [**SDK_CORE.md**](SDK_CORE.md): Foundation â€” IFileStateManager port and adapter.
- [**SDK_AGENT_RUNNER.md**](../agents/SDK_AGENT_RUNNER.md): Outbound port implementation.
- [**ARCHITECTURE.md**](../../adr/ARCHITECTURE.md): Ports-and-Adapters structure.
