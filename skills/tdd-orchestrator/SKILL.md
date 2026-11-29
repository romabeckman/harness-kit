---
name: tdd-orchestrator
description: Run test-driven development in interactive sessions or under the autonomous orchestrator. Covers RED, GREEN, REFACTOR, final verification, and the handoff required by the selected mode.
---

# TDD Orchestrator

## Select the mode

- Use [Autonomous TDD](references/AUTONOMOUS.md) when invoked by the autonomous orchestrator or explicitly asked to run in autonomous mode.
- Otherwise use [Interactive TDD](references/INTERACTIVE.md).

Read the selected mode reference and follow the shared workflow below. Open the linked Memory sections at the indicated steps.

## Project context

### Fast-path orientation

| Document | Purpose |
|---|---|
| `docs/.digest.md` | Executive summary of architecture pattern, layers, test framework, run commands, coverage thresholds |
| `docs/.graph.json` | Complete relation graph index for 1-hop document lookup and dependency traversal |
| `docs/business/intent.md` (if present) | Project purpose and business objectives used to check task alignment |

Read the intent in each owning project even when the digest covers the technical baseline. Use graph nodes of type `business` to select additional documents only when they affect the task, rules, or acceptance criteria. If the graph is missing or stale, look for relevant files directly under `docs/business/`. Business context informs the task; send material conflicts with the applicable specification to refinement. Fall back to the full ADRs below if the digest is missing or deeper technical context is required.

### Feature micrograph routing

After macro orientation:

1. Match `${featureId}` and `${domain}` against `.graph.json` node IDs, titles, paths, and tags.
2. Resolve the selected feature node's `related_docs`:
   - Read every document in `must_read`.
   - Evaluate each `optional[].description` against `${tasks}`, current requirements, and applicable task context.
   - Read only optional documents whose condition applies.
3. Resolve document paths through `.graph.json` `nodes[]`.
4. Start with frontmatter and the top `graph` block of the selected document under `docs/feature/`.
5. Validate every routed path exists. If any path is stale or feature node is absent, use `rg --files` plus targeted `rg` searches, then continue with discovered paths.
6. RED phase: read relevant `test_files` first.
7. GREEN phase: read relevant files in this order: `entrypoints`, `registration_files`, `reference_files`, then `code_files`.
8. Read full feature prose only when implementation needs design context not present in digest, graph, specs, or routed code.

### Baseline documents

| Document | Purpose |
|---|---|
| `docs/README.md` | Project ecosystem overview; identifies mandatory vs optional docs |
| `docs/adr/ARCHITECTURE.md` | Architectural guides, design patterns, code structure |
| `docs/adr/TESTS.md` | Testing tools, frameworks, and adopted standards |

Keep feature routing in its existing documents. Do not copy routing arrays into `.graph.json` or create a second routing artifact.

## Shared TDD workflow

### Step 1 — RED

After routing the feature and loading the applicable requirements, follow [Published guidance before RED](references/MEMORY.md#published-guidance-before-red). Choose tests according to the selected mode.

- Use test framework and commands from `.digest.md`; consult `docs/adr/TESTS.md` only when digest detail is missing or ambiguous
- Create test structure (unit / integration / functional)
- Write tests following AAA pattern (Arrange, Act, Assert)
- Include positive and negative scenarios
- Verify that each new or changed RED test fails for the expected reason before implementation.

### Step 2 — GREEN and REFACTOR

- Implement **minimum code** to make tests pass — no over-engineering
- After GREEN: refactor to remove duplication and improve readability
- Keep tests green throughout refactor
- Follow constraints from `.digest.md`; consult `docs/adr/ARCHITECTURE.md` only when work crosses architectural boundaries or digest detail is insufficient

### Step 3 — Run tests

Execute full test suite using verified command from `.digest.md`; fall back to `docs/adr/TESTS.md` when unavailable.

```
IF all tests pass → proceed to Step 4

IF any test fails:
    1. Route diagnosis to the developer-debugging agent BEFORE attempting any fix
    2. Follow 4 debugging phases: Root Cause → Pattern Analysis → Hypothesis → Implementation
    3. Fix production code through this tdd-orchestrator RED/GREEN/REFACTOR workflow
       IRON LAW: never change tests to force passing unless test was conceptually wrong
    4. Re-run tests → repeat until all pass
```

### Step 4 — Final validation

Run the full suite one last time before declaring completion. Require all tests to pass and report the actual command and verified output. Follow [Evidence at final validation](references/MEMORY.md#evidence-at-final-validation) for observed RED guidance decisions, then use the selected mode’s post-validation instructions.

## Shared constraints

- Run tests after every change. Keep correct tests intact when fixing production defects.
- Resolve language, framework, and architecture from project documentation.
- Package installations, new environment configuration, and virtualization are user actions. If a dependency file changes, provide the exact install command. In a restricted environment, provide the exact commands the user needs to run.
