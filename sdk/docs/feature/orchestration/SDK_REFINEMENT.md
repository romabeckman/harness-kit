---
doc_type: feature
domain: refinement
stack: [TypeScript, Node.js]
node_id: "feature:sdk_refinement"
tags: [refinement, pbb, planning, questions]
edges:
  - relation: implements
    target: "adr:architecture"
  - relation: tested_by
    target: "adr:tests"
updated: "2026-12-14"
---
```graph
{"node_id":"feature:sdk_refinement","domain":"refinement","implements":["adr:architecture"],"tested_by":["adr:tests"],"entrypoints":["src/downstream/orchestrator/phases/RefinementHandler.ts"],"registration_files":[],"reference_files":["src/downstream/orchestrator/prompts/refinement/next-question.md"],"code_files":["src/downstream/orchestrator/services/RefinementDraftService.ts","src/downstream/orchestrator/services/RefinementQuestionService.ts","src/downstream/orchestrator/utils/PbbContract.ts","src/downstream/orchestrator/services/PlanningPromptService.ts","src/infrastructure/file-state/FileStateManager.ts"],"test_files":["src/downstream/orchestrator/phases/__tests__/RefinementHandler.test.ts","src/downstream/orchestrator/phases/__tests__/RefinementPublication.test.ts","src/downstream/orchestrator/utils/__tests__/PbbContract.test.ts","src/infrastructure/file-state/__tests__/RefinementAtomicWrite.test.ts","tests/unit/phases/t08-refinement-handler.test.ts"],"knowledge":{"schema_version":1,"entities":[{"id":"capability:refinement","type":"capability","label":"Refinement","definition":"Collect decisions and publish a validated refinement for downstream phases.","aliases":[]},{"id":"contract:pbb-refinement","type":"contract","label":"PBB refinement","definition":"Business context with traceable PBI records, evidence and decision status.","aliases":[]}],"claims":[{"id":"claim:refinement-staged-publication","subject":"capability:refinement","relation":"exposes","object":"contract:pbb-refinement","statement":"Refinement reads agent-written questions and reassesses pending decisions after each answer. It validates a staged REFINEMENT.md against the PBB contract and evidence, requesting one correction on issues. It publishes a valid draft or falls back to the original scope and business answers. Validation and correction failures allow Bootstrap to proceed.","kind":"observation","status":"supported","evidence":[{"kind":"code","source":"src/downstream/orchestrator/phases/RefinementHandler.ts","locator":"handle","snapshot":null},{"kind":"code","source":"src/downstream/orchestrator/services/RefinementQuestionService.ts","locator":"collectEvidence and requestQuestions","snapshot":null},{"kind":"code","source":"src/downstream/orchestrator/services/RefinementDraftService.ts","locator":"publishRefinementDraft and readDraft","snapshot":null},{"kind":"code","source":"src/downstream/orchestrator/utils/PbbContract.ts","locator":"validatePbbContract","snapshot":null},{"kind":"code","source":"src/infrastructure/file-state/FileStateManager.ts","locator":"saveRefinement","snapshot":null},{"kind":"code","source":"src/downstream/orchestrator/prompts/refinement/correction.md","locator":"validation_issues and correction instructions","snapshot":null}],"derived_from":[],"gap":null},{"id":"claim:refinement-setup-planning","subject":"contract:pbb-refinement","relation":null,"object":null,"statement":"Refinement records setup answers, authorship and status in QUESTIONS.json. Initial and resumed Planning prompts reload these decisions for applicable projects.","kind":"observation","status":"supported","evidence":[{"kind":"code","source":"src/infrastructure/file-state/FileStateManager.ts","locator":"saveRefinementEvidence and loadSetupDecisions","snapshot":null},{"kind":"code","source":"src/downstream/orchestrator/services/PlanningPromptService.ts","locator":"buildSetupDecisionsSection","snapshot":null}],"derived_from":[],"gap":null},{"id":"claim:refinement-pbb-scope-skip","subject":"capability:refinement","relation":null,"object":null,"statement":"When SCOPE.md exists and its text matches, in order, the headings ## 1. Product, ## 6. Product Backlog and ## 7. Traceability with the literal PBB-Contract: 2 marker between the first and second headings, RefinementHandler proceeds to Bootstrap without requesting refinement. This structural signature does not validate other headings, PBB fields or references.","kind":"observation","status":"supported","evidence":[{"kind":"code","source":"src/downstream/orchestrator/phases/RefinementHandler.ts","locator":"PBB_SCOPE_PATTERN and handle","snapshot":null},{"kind":"test_definition","source":"src/downstream/orchestrator/phases/__tests__/RefinementHandler.test.ts","locator":"passes through to Phase.BOOTSTRAP when SCOPE.md has the four PBB signature characteristics","snapshot":null}],"derived_from":[],"gap":null}]}}
```

# SDK REFINEMENT

Collect refinement decisions and publish validated PBB context for subsequent phases.

## OVERVIEW

- **Refinement/bootstrap/planning.** Optional PBB refinement precedes Bootstrap for empty backlogs. Answers inform subsequent questions and can remove pending ones. Enter accepts the recommendation, `/edit` opens a multiline editor, and `/defer` and `/unknown` record unresolved decisions. Bootstrap and Planning carry PBI mappings, commercial order and applicable decisions. Populated backlogs resume at Planning or later.
- **Existing PBB scope.** When an existing `SCOPE.md` contains, in order, `## 1. Product`, `PBB-Contract: 2`, `## 6. Product Backlog`, and `## 7. Traceability`, refinement advances directly to Bootstrap without invoking an agent. This structural signature does not validate other headings, fields, or references.
- **Refinement evidence.** `PBB-Contract: 2` decisions and deferrals match evidence by question ID; ID-bearing references are validated.
- **Refinement validation.** Priorities cite assumptions or provisional decisions. The orchestrator validates the draft, requests one correction, and falls back to the original scope and answers before Bootstrap.
- **Planning context.** Initial and resumed Planning use the same rendering policy and decisions.
- **Project setup.** Refinement asks up to four setup questions for initial projects or missing implementations, recording answers, authorship and status in `QUESTIONS.json` before `REFINEMENT.md`. Planning and Development (`initial`/`rework`) reload `setup_decisions` when `REFINEMENT.md` is active.

## PUBLICATION AND VALIDATION

Refinement consolidation requires an original-scope placeholder after the document title. The SDK inserts the original scope after validating the staged PBB draft; a missing or duplicated placeholder triggers correction and the usual fallback.

## BEST PRACTICES

REQUIRED: When refinement runs, invoke `harness-kit:pbb-design` through `harness-kit:cto`, transition to BOOTSTRAP, and preserve PBB decisions and provisional assumptions in Planning.
ALLOWED: Ask 0â€“12 PBB gap questions; keep `Frontend Screens & Visualization` as an optional evidence-based complement.

## REFERENCES

- [**SDK_CORE.md**](SDK_CORE.md): Orchestration cycle and phase transitions.
- [**ARCHITECTURE.md**](../../adr/ARCHITECTURE.md): Architecture and layer boundaries.
- [**TESTS.md**](../../adr/TESTS.md): Test strategy.
