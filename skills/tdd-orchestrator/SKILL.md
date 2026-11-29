---
name: tdd-orchestrator
description: Run test-driven development in interactive sessions or under the autonomous orchestrator. Covers RED, GREEN, REFACTOR, final verification, and the handoff required by the selected mode.
---

# TDD Orchestrator

## Select the mode

- Use [Autonomous TDD](references/AUTONOMOUS.md) when invoked by the autonomous orchestrator or explicitly asked to run in autonomous mode.
- Otherwise use [Interactive TDD](references/INTERACTIVE.md).

Read the selected mode reference and follow the steps below. This document routes every phase; the mode-specific references supply the detailed procedures.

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

Keep a phase checkpoint in the task's existing session or run record with the task ID, current step, delegated agent IDs, returned results and evidence locators. Before advancing, check that the current step's required result has actually returned. In an interactive batch, finish Steps 5 and 6 for each delivery before starting the next delivery. A returned, verified selection with no applicable hypothesis or a documented future evaluation prerequisite completes dispatch for that delivery. A running delegation or an absent or invalid report keeps the phase pending and stops automatic advancement.

At any step, an unexpected test failure requires delegated diagnosis before editing production code, fixtures or assertions. Preserve the failing command and output and wait for the diagnosis before choosing a correction. Expected failures establishing RED proceed to GREEN. If diagnosis cannot be delegated, record the blocked phase and required action.

### Step 1 — RED

For an ordinary interactive task, before the first edit or test run, preserve a reconstructible starting snapshot of the owning project (code, tests, specifications and relevant local changes, including untracked inputs). A commit is sufficient when it reproduces those inputs. Preserve the active hypothesis records as of that same point for later comparison of IDs, revisions, terms and origins. Keep both locators with the task/session ID until Step 6. Capture the records without exposing their contents to test selection. If capture is unavailable, record the gap and continue TDD. In a paired evaluation session, use the evaluator-provided starting copy and skip this capture.

After routing the feature and loading the applicable requirements, follow [Published guidance before RED](references/RED-GUIDANCE.md#published-guidance-before-red). Choose tests according to the selected mode.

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
       Wait for the diagnostic report and record its locator before changing code or tests.
    2. Follow 4 debugging phases: Root Cause → Pattern Analysis → Hypothesis → Implementation
    3. Fix production code through this tdd-orchestrator RED/GREEN/REFACTOR workflow
       IRON LAW: never change tests to force passing unless test was conceptually wrong
    4. Re-run tests → repeat until all pass
```

### Step 4 — Final validation

Run the full suite one last time before declaring completion. Require all tests to pass and report the actual command and verified output. Follow [Evidence at final validation](references/RED-GUIDANCE.md#evidence-at-final-validation) for observed guidance decisions.

### Step 5 — Interactive review and documentation

If Dream Evaluator designated this session as a paired evaluation arm, return the first submission, observed RED evidence and validation result to the evaluator here. End the session before post-task delegation. For an autonomous arm, include any machine-readable output required by its caller in that submission.

In interactive mode only, after Step 4 passes, delegate and follow [Memory and Dreaming](references/MEMORY.md). Wait for its report; preserve the verified engineering result and identify any incomplete review. Then proceed to Step 6 even if the review is incomplete. In autonomous mode, skip this step; the autonomous caller owns post-acceptance review and documentation.

### Step 6 — Mode-specific completion

- **Interactive:** After Step 5, start a separate independent subagent and follow [Dream Evaluation](references/DREAM-EVALUATION.md). Wait for its report and report outcomes or pending actions before closing.
- **Autonomous:** Follow [Machine-readable output](references/AUTONOMOUS.md#step-6--machine-readable-output) and return the handoff to the autonomous caller. Do not run the interactive Memory or Dream Evaluation procedures.

## Shared constraints

- Run tests after every change. Keep correct tests intact when fixing production defects.
- Resolve language, framework, and architecture from project documentation.
- Package installations, new environment configuration, and virtualization are user actions. If a dependency file changes, provide the exact install command. In a restricted environment, provide the exact commands the user needs to run.
