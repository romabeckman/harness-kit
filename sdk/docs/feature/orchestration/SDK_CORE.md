---
doc_type: feature
domain: core
stack: [TypeScript, Node.js]
node_id: "feature:sdk_core"
tags: [sdk, orchestrator, state-machine, core]
edges:
  - relation: implements
    target: "adr:architecture"
  - relation: tested_by
    target: "adr:tests"
  - relation: references
    target: "feature:sdk_refinement"
    read: optional
    when: "When changing refinement questions, PBB validation, or publication."
updated: "2026-12-14"
---
```graph
{"node_id":"feature:sdk_core","domain":"core","implements":["adr:architecture"],"tested_by":["adr:tests"],"entrypoints":["src/downstream/orchestrator/HarnessOrchestrator.ts"],"registration_files":["src/downstream/orchestrator/ChainBuilder.ts","src/downstream/orchestrator/phases/index.ts"],"reference_files":["src/downstream/orchestrator/phases/AbstractPhaseHandler.ts","src/downstream/orchestrator/prompts/development/red-guidance.md","src/downstream/orchestrator/prompts/scope-review/coverage.md"],"code_files":["src/downstream/context-assembler/ContextAssembler.ts","src/downstream/context-assembler/types.ts","src/shared/json-extraction/JsonExtractionProtocol.ts","src/shared/json-extraction/types.ts","src/downstream/orchestrator/ReentryResolver.ts","src/downstream/orchestrator/phases/BootstrapHandler.ts","src/downstream/orchestrator/phases/CascadeBlockedHandler.ts","src/downstream/orchestrator/phases/DeployHandler.ts","src/downstream/orchestrator/phases/DevelopmentHandler.ts","src/downstream/orchestrator/phases/MemoryHandler.ts","src/downstream/orchestrator/phases/PlanningHandler.ts","src/downstream/orchestrator/phases/ReviewHandler.ts","src/downstream/orchestrator/phases/TransitionHandler.ts","src/downstream/orchestrator/services/AgentInvocationService.ts","src/downstream/orchestrator/services/PhaseDecisionLogger.ts","src/downstream/orchestrator/services/ProjectStateService.ts","src/downstream/orchestrator/services/ReviewFailureService.ts","src/downstream/orchestrator/types.ts","src/downstream/orchestrator/utils/GitSensitiveFiles.ts","src/downstream/orchestrator/utils/OrchestratorFormatter.ts","src/downstream/orchestrator/utils/PhaseFileUtils.ts","src/downstream/orchestrator/utils/PromptHelpers.ts","src/downstream/orchestrator/utils/SessionHelpers.ts","src/infrastructure/settings/DefaultSettings.ts","src/infrastructure/settings/HarnessSettings.ts","src/downstream/telemetry/TokenLedger.ts","src/downstream/validation-gate/ValidationGate.ts","src/downstream/validation-gate/types.ts","src/downstream/orchestrator/utils/PromptTemplate.ts","src/infrastructure/file-state/DreamingEpisodeStore.ts","src/infrastructure/file-state/DreamingHandoffs.ts","src/infrastructure/file-state/DreamingAnalysis.ts","src/infrastructure/file-state/FileStateManager.ts","src/downstream/orchestrator/services/PlanningPromptService.ts","src/downstream/orchestrator/services/SpecificationPromptService.ts","src/downstream/orchestrator/services/TddOutputService.ts","src/downstream/orchestrator/phases/ScopeReviewHandler.ts","src/downstream/orchestrator/services/ScopeReviewBatch.ts","src/infrastructure/file-state/parsers/BacklogParser.ts"],"test_files":["src/downstream/context-assembler/__tests__/ContextAssembler.test.ts","src/downstream/orchestrator/__tests__/HarnessOrchestrator.test.ts","src/downstream/orchestrator/phases/__tests__/BootstrapHandler.test.ts","src/downstream/orchestrator/phases/__tests__/CascadeBlockedHandler.test.ts","src/downstream/orchestrator/phases/__tests__/PhaseAHandler.test.ts","src/downstream/orchestrator/phases/__tests__/PhaseBHandler.test.ts","src/downstream/orchestrator/phases/__tests__/PhaseFHandler.test.ts","src/downstream/orchestrator/phases/__tests__/ReviewHandler.test.ts","src/downstream/orchestrator/services/__tests__/ProjectStateService.test.ts","src/downstream/orchestrator/services/__tests__/ProjectStateService.spec-readiness.test.ts","src/downstream/orchestrator/utils/__tests__/GitSensitiveFiles.test.ts","src/downstream/orchestrator/utils/__tests__/PhaseFileUtils.test.ts","src/downstream/orchestrator/utils/__tests__/PromptHelpers.test.ts","src/downstream/validation-gate/__tests__/ValidationGate.test.ts","tests/integration/t11-orchestrator-bootstrap-phasea.test.ts","tests/integration/t12-orchestrator-phaseb.test.ts","tests/integration/t13-orchestrator-phasec.test.ts","tests/unit/phases/t04-phasec-handler.test.ts","tests/unit/phases/t06-phasee-handler.test.ts","tests/unit/t09-reentry-resolver.test.ts","tests/unit/t10-state-machine.test.ts","src/downstream/orchestrator/utils/__tests__/PromptTemplate.test.ts","src/infrastructure/file-state/__tests__/DreamingEpisodeStore.test.ts","src/infrastructure/file-state/__tests__/DreamingHandoffs.test.ts","src/infrastructure/file-state/__tests__/DreamingAnalysis.test.ts","src/downstream/orchestrator/phases/__tests__/ScopeReviewHandler.test.ts","src/downstream/orchestrator/services/__tests__/ScopeReviewBatch.test.ts","src/infrastructure/file-state/parsers/__tests__/BacklogParser.test.ts"],"knowledge":{"schema_version":1,"entities":[{"id":"capability:orchestration-cycle","type":"capability","label":"Orchestration cycle","definition":"Run the project workflow through persisted phases using configured handlers and state.","aliases":[]},{"id":"contract:phase-prompts","type":"contract","label":"Phase prompt templates","definition":"Templates and values rendered for orchestrator agent invocations.","aliases":[]},{"id":"rule:review-policy-block","type":"rule","label":"Review policy block","definition":"A provider refusal prevents review approval and publishing the affected changes.","aliases":[]}],"claims":[{"id":"claim:orchestrator-phase-chain","subject":"capability:orchestration-cycle","relation":null,"object":null,"statement":"HarnessOrchestrator.run enters the resolved re-entry phase and processes the configured phase chain until the orchestration loop completes.","kind":"observation","status":"supported","evidence":[{"kind":"code","source":"src/downstream/orchestrator/HarnessOrchestrator.ts","locator":"run and ReentryResolver.resolve call","snapshot":null}],"derived_from":[],"gap":null},{"id":"claim:phase-prompt-rendering","subject":"contract:phase-prompts","relation":null,"object":null,"statement":"Phase prompt services select templates and values; rendering expands line arrays, performs one-pass substitutions, and fails when a referenced value is absent.","kind":"observation","status":"supported","evidence":[{"kind":"code","source":"src/downstream/orchestrator/utils/PromptTemplate.ts","locator":"renderPrompt and loadPrompt","snapshot":null},{"kind":"code","source":"src/downstream/orchestrator/services/PlanningPromptService.ts","locator":"buildPlanningPrompt","snapshot":null}],"derived_from":[],"gap":null},{"id":"claim:review-policy-block","subject":"capability:orchestration-cycle","relation":"constrained_by","object":"rule:review-policy-block","statement":"When a reviewer reports SAFETY_POLICY_BLOCKED, ReviewFailureService emits a terminal warning, records the refusal, and marks the feature FAILED without scoring or rework. ReviewHandler advances to transition so the next pending feature can go through review. An unresolved block prevents deployment until a subsequent review passes.","kind":"observation","status":"supported","evidence":[{"kind":"code","source":"src/downstream/orchestrator/services/ReviewFailureService.ts","locator":"resolveOutputs and failReview","snapshot":null},{"kind":"code","source":"src/downstream/orchestrator/phases/ReviewHandler.ts","locator":"handle","snapshot":null},{"kind":"code","source":"src/downstream/orchestrator/phases/TransitionHandler.ts","locator":"handle","snapshot":null},{"kind":"code","source":"src/downstream/orchestrator/phases/DeployHandler.ts","locator":"reviewPolicyBlockedFeatures guard","snapshot":null}],"derived_from":[],"gap":null},{"id":"claim:development-review-handoff","subject":"capability:orchestration-cycle","relation":null,"object":null,"statement":"Development requires a TDD report and sends the attempt to Review even if the file is missing or invalid. Review receives matching evidence or an availability notice and determines the verdict independently.","kind":"observation","status":"supported","evidence":[{"kind":"code","source":"src/downstream/orchestrator/phases/DevelopmentHandler.ts","locator":"handle and canResumeReview","snapshot":null},{"kind":"code","source":"src/downstream/orchestrator/utils/PhaseFileUtils.ts","locator":"readCompletedTddOutput","snapshot":null},{"kind":"code","source":"src/infrastructure/file-state/DreamingEpisodeStore.ts","locator":"canResume","snapshot":null},{"kind":"code","source":"src/downstream/orchestrator/phases/ReviewHandler.ts","locator":"handle and processDecision","snapshot":null},{"kind":"code","source":"src/downstream/orchestrator/services/ReviewPromptService.ts","locator":"buildTddSummary","snapshot":null}],"derived_from":[],"gap":null},{"id":"claim:dreaming-episode-lifecycle","subject":"capability:orchestration-cycle","relation":null,"object":null,"statement":"After PASS, Review verifies Dreaming receipts and invokes Dream Evaluator for created hypotheses when automatic dispatch is explicitly enabled. Invocation failures are logged for retry without changing the verdict. Transition closes the episode chain.","kind":"observation","status":"supported","evidence":[{"kind":"code","source":"src/downstream/orchestrator/phases/ReviewHandler.ts","locator":"handle and recordReview","snapshot":null},{"kind":"code","source":"src/downstream/orchestrator/phases/TransitionHandler.ts","locator":"handle calls closeFeature","snapshot":null},{"kind":"code","source":"src/downstream/orchestrator/phases/MemoryHandler.ts","locator":"handle supplies and confirms Dreaming handoffs","snapshot":null},{"kind":"code","source":"src/infrastructure/file-state/DreamingAnalysis.ts","locator":"validateDreamingReceipt","snapshot":null}],"derived_from":[],"gap":null}]}}
```

# SDK CORE

Implements SDK orchestration as an importable library.

## OVERVIEW
`sdk_core` provides `HarnessOrchestrator`, phase handlers, payloads, validation, and state ports.

## FOLDER STRUCTURE
<folder_structure>
```
sdk/src/
├── index.ts                          # Public re-exports only
├── orchestrator/
│   ├── HarnessOrchestrator.ts        # State machine loop & session storage
│   ├── phases/                       # Chain-of-Responsibility handlers
│   └── ReentryResolver.ts            # Ordered re-entry predicates
├── file-state/
│   └── FileStateManager.ts           # IFileStateManager implementation
├── context-assembler/
│   └── ContextAssembler.ts           # Per-phase payload builders
└── validation-gate/
    └── ValidationGate.ts             # Pure evaluate() function
```
</folder_structure>

## MAIN CONCEPTS

### State Machine Architecture
- **Ports and adapters**: Keep orchestration independent from runners and persistence.
- **State safety**: Use atomic writes and never-throw JSON extraction outcomes.
- **Sessions**: See [AGENT-SESSIONS.md](../../adr/AGENT-SESSIONS.md) for reuse and lifecycle.
- **Phase services**: Handlers compose service classes. Development and Review share TDD output and specification prompts. `PromptTemplate` substitutes once, expands arrays, and reports missing values.
- **Refinement.** See [SDK_REFINEMENT.md](SDK_REFINEMENT.md) for questions, validation, publication, and setup decisions.
- **Project setup.** Bootstrap runs `harness-kit:memory-setup` in autonomous mode for projects missing `docs/.digest.md`, `docs/.graph.json`, or `docs/business/intent.md`.
- **Review/transition**: Review or cascade persists `COMPLETED`, `BLOCKED`, or `FAILED` before TRANSITION. TRANSITION rejects non-terminal features, clears their sessions, and routes the next feature to PLANNING.
- **Resume consistency**: Prefer the configured active feature when rebuilding state, keeping terminal features available to TRANSITION after restart.
- **Review policy refusal**: Marks the feature `FAILED`, emits a terminal warning, and records the refusal in `DECISIONS.md`. Deployment stays paused while unresolved.
- **Review/memory**: Carry TDD metrics, files and handoff; TL/QA prompts use explicit severity deductions (`CRITICAL -0.30`, `HIGH -0.15`, `MEDIUM -0.05`, `LOW 0.00`/`-0.05` cluster) and re-read current files on rework.

### Scope coverage review

Bootstrap requests a coverage mapping between approved behavior and planned features, reconciling the refinement with the original scope and explicit human decisions. After MEMORY, including when memory is skipped, SCOPE_REVIEW independently checks the entire product using the backlog, scope, refinement, decisions, code, and tests. Its [prompt](../../../src/downstream/orchestrator/prompts/scope-review/coverage.md) defines the review stages and the output contract. Every round returns operational status and candidate features in a unique temporary JSON file. Review memory in `docs/product/SCOPE_REVIEW.md` records proven gaps, material ambiguities for human follow-up, and material coverage changes. A clean initial review can complete without creating that file.

The result identifies all proven pending gaps with unique, case-sensitive ASCII letter, digit, underscore or hyphen IDs. `INCOMPLETE` requires at least one. `COMPLETE` requires none and accepts an omitted `pendingGapIds` for legacy results. Each proposed feature lists a non-empty subset in `gapIds`. Each ID may appear in at most one proposal per batch. Pending gaps may remain unassigned. Existing review memory must contain exactly one left-aligned `Pending-Gaps:` JSON array whose IDs match the result regardless of order. Legacy memory must be reconciled and given that line. An agent deleting existing memory causes the round to fail. The handler attempts to restore the previous contents if the file remains absent.

The SDK validates each candidate and its dependencies before atomically publishing a batch to the backlog. Objectives are optional for legacy features and required for supplements. Planning receives populated objectives. Each batch consumes one global scope rework, and a backlog marker supports recovery after publication. Publication or recovery records the batch-to-planning decision once. A failed backlog publication records no such decision. An incomplete diagnostic or a round without eligible corrections halts before deployment. Technical failures retain the review phase for resume. Scope review uses bootstrap model settings and shares a session during the active run.

With `--debug`, scope review keeps each original `.BACKLOG-<uuid>.json` in the product directory, including rejected results. Every attempt reads its own unique file, and backlog recovery uses the published batch marker. Without debug, the SDK removes the round's JSON when the attempt ends.

## PROJECT DREAMING IN THE PHASE CHAIN

| Phase | Behavior |
|---|---|
| DEVELOPMENT | Prompts require the report and route tasks to RED guidance. Debug mode copies each fresh report verbatim to `docs/specs/{domain}/.debug/TDD-OUTPUT-<timestamp>-<uuid>.json` before normalization; copy failures warn. The SDK normalizes legacy status and rework-count mismatches locally. Valid reports complete tasks; missing or invalid output keeps tasks pending until Review. Episodes preserve project-scoped evidence. |
| REVIEW | TL and QA verify specs, changes and matching TDD evidence (or an availability notice). Debug copies fresh `TL.json` and `QA.json` to `.debug/{TL,QA}-<timestamp>-<uuid>.json` per attempt; copy errors warn. |
| TRANSITION | A terminal feature closes its episode and linked retries. A runner session can span multiple attempts. |
| MEMORY | Runs Dreaming for closed accepted episodes and checks owner receipts. Opt-in evaluates new hypotheses. Project Memory applies ready handoffs and verifies canonical results; failures stay pending. |

Episodes live under `docs/product/project-dreaming/episodes/` by default; candidate Markdown belongs to the owning project. Episode IDs distinguish attempts reusing a session. Receipts and source fingerprints are stored per terminal episode and project; broken or cyclic chains stay incomplete. Pending tasks resume from matching accepted output; legacy successful outputs remain usable with completed tasks.

## HOW TO USE THE ORCHESTRATOR API

Instantiate `HarnessOrchestrator` with scope, project paths and an `IAgentRunner`; call `run()` to start or resume.

## PARAMETERS / CONFIGURATIONS

| Name | Type | Required | Description | Default |
|---|---|---|---|---|
| `scope` | string | Yes | The objective for the current cycle | â€” |
| `projectPaths` | string[] | Yes | Directories involved | â€” |
| `agentRunner` | IAgentRunner | No | Runner implementation | Auto-detected |
| `enableDreaming` | boolean | No | Analyze eligible episodes and evaluate new hypotheses during MEMORY. Project Memory handles pending publication handoffs independently. | false |
| `scopeReviewReworks` | number | No | Maximum supplemental scope review batches. CLI exposes `--scope-review-reworks`. | Effective feature rework limit, otherwise 2 |
| `productDir` | string | No | Custom output directory for docs | `docs/product/` |

## BEST PRACTICES

REQUIRED: Check staged Git paths with the shared sensitive-file utility before deployment.
REQUIRED: Use `isExtractionError` / `isExtractionResult` type guards to branch on extraction outcomes.
REQUIRED: Keep `001-*` and `002-*` files at most 5,000 characters with `InlinePolicy = 'never'`.
ALLOWED: Generate `003-*` and `004-*` files with `InlinePolicy = 'always'`.
REQUIRED: Ground `HIGH`-complexity refinement answers in each applicable `003-${PROJECT_NAME}-tactical-design.md`.
REQUIRED: Pass the active runner to `inlineOrReference`; `writePromptToStdin = false` emits file references only.
REQUIRED: Render business context with policy `always` in Bootstrap, Planning, Refinement, Development retries, Review and Memory; initial/rework Development also pass `<planning_source_ref>` (file path only, confined to `<feature>`/`<tasks>`) and `<setup_decisions>`, and inline `<latest_rework_round>` when `REWORK-LOG.md` exceeds `FORCE_INLINE_MAX` (15,000 chars). Resolve concrete `003-*`/`004-*` filenames when referencing specs.
PROHIBITED: Mutating state directly without using `IFileStateManager`.
REQUIRED: Follow the session lifecycle in [AGENT-SESSIONS.md](../../adr/AGENT-SESSIONS.md).
REQUIRED: Run Tech Lead and adversarial QA reviews when validation is enabled, including fast mode.
REQUIRED: Separate typed `readTddOutput` parsing from `summarizeTddOutput` audit formatting.
REQUIRED: In `LOW` planning, request only `003-*` and `004-*`; never generate global `001-*` or `002-*` documents.
REQUIRED: Accept planning only with ordered tasks, non-empty scenarios, and task rows owned by the active feature.
REQUIRED: Generate `TDD-OUTPUT.json` in Development. Record report problems and pass matching evidence or an availability notice to Review. Review evaluates the implementation independently.
REQUIRED: Resume pending task completion from an existing handoff only when the episode identifies the accepted output and those in-progress tasks.
REQUIRED: When review is skipped, record the decision without synthetic Tech Lead or QA scores.
REQUIRED: Summarize completed work and review focus in `TDD-OUTPUT.json.developerHandoff` (truncated to 500 characters in `ContextAssembler` if longer).

## REFERENCES

- [**SDK_REFINEMENT.md**](SDK_REFINEMENT.md): Refinement questions, PBB validation, and publication.

- [**ARCHITECTURE.md**](../../adr/ARCHITECTURE.md): Architectural decisions like Ports and Adapters.
- [**TESTS.md**](../../adr/TESTS.md): Test documentation.
- [SDK diagnosis](../agents/SDK_DIAGNOSE.md): Post-trace episode processing and handoff queue.
