# HarnessKit: Daily Use Playbook

Practical routing guide for project skills and agents. Invoke only the smallest workflow that covers the task.

> [!TIP]
> Refinement in Flow 2 is optional. For clear, bounded changes, invoke `tdd-orchestrator` directly in Flow 3 and use existing project memory to guide development. For complex scenarios needing refinement, start with business refinement using `pbb-design`, then technical refinement using `scope-refinement`. The flow numbers organize this guide; they are not mandatory steps for every task.

Commands below use the HarnessKit slash-command syntax. Supply the task context with the invocation. Exact execution rules remain in each skill's `SKILL.md`; agent names identify responsibility rather than additional mandatory invocations.

For interactive use, enter these commands in your AI coding tool with the HarnessKit plugin installed. You can review results and clarify the next request between invocations. Commands beginning with `hrns` belong in a terminal and are covered by the separate [CLI playbook](../../sdk/docs/PLAYBOOK-DAILY-USE.md).

## Before starting

- Identify project path, domain, desired outcome, acceptance criteria, and constraints.
- Route an explicitly supplied document path directly. Otherwise, use `docs/.digest.md` and `docs/.graph.json` for targeted orientation. Follow required related documents and only relevant optional routes; fall back to scoped file searches when routing is missing or stale.
- Preserve user and repository rules. Skills do not override them.
- Choose an agent whose ownership matches the work.
- Define applicable checks before starting. Require executed evidence for implementation and runtime claims; distinguish documentation checks, inspected source, and unverified behavior.

## Where to start for a new or existing project

Choose the entry point based on whether you need product discovery or project-level technical context. `Project Memory` is maintained inside each software project. `Business Memory` stores product and domain knowledge separately. `run-upstream` coordinates Business Memory, so it is the entry point for structuring product intent and an initiative.

| Situation | Start with | Then |
| --- | --- | --- |
| New product or project with no existing services or meaningful repository context | `run-upstream` directly | Let its Bootstrap create or connect the Business Memory initiative, then continue product discovery. `memory-setup` can wait until a repository has technical structure to document. |
| Existing product with independent services whose project memory is missing, partial, or no longer reliable | `memory-setup` once in each independent project root | After initializing or reconciling technical context, invoke `run-upstream` once for the product or change you want to structure. |
| Existing product whose service project memories are already usable | `run-upstream` directly | Bootstrap retrieves or resumes the Business Memory initiative and can consult project context when needed. |

Do not invoke `business-memory` as a substitute for the upstream workflow. It is the persistence and retrieval capability that `run-upstream` coordinates. Do not run `memory-setup` once for the whole multi-service product unless those services share one project root and one project boundary.

## Decision guide

| Need | Skill | Primary agent |
| --- | --- | --- |
| Initialize project memory or complete a partial setup | `memory-setup` | main agent coordinates setup |
| Retrieve or consolidate persistent business-domain memory | `business-memory` | main agent routes via `memory_graph.py` |
| Update or consolidate durable docs | `project-memory` | `software-architect` |
| Orchestrate collaborative upstream discovery, Lean Inception MVP, and handoff | `run-upstream` | main agent facilitates with `business-memory`, `pbb-design`, and `ui-prototype` |
| Refine business problems, outcomes, personas, and backlog | `pbb-design` | main agent conducts business refinement |
| Refine technical scope, domain models, or cross-domain dependencies | `scope-refinement` | `software-architect` |
| Review a feature as a local prototype | `ui-prototype` | main agent creates a static, scripted, or explicitly functional artifact |
| Convert a prototype into UI structure | `ui-prototype` or `read-ui-prototype` | specification targets `developer-frontend` |
| Implement backend work | `tdd-orchestrator` | `developer-backend` |
| Implement frontend work | `tdd-orchestrator` | `developer-frontend` |
| Implement test-focused work | `tdd-orchestrator` | `developer-qa` |
| Implement CI/CD or infrastructure work | `tdd-orchestrator` | `developer-devops` |
| Diagnose an unknown failure | investigation workflow | `developer-debugging` |
| Review systemic technical risk | `the-grumpy-tech-lead` | `harness-tech-lead` |
| Probe edge cases and security | `adversarial-qa` | `harness-qa` |
| Validate acceptance behavior against a running application | `qa-orchestrator` | main agent coordinates runtime QA |
| Prepare technical delivery and choose a route | `run-downstream` | confirms scope, checkouts and route |
| Run the complete backlog loop | `autonomous-orchestrator` | owns product state and delegates specialists |
| Propose test-selection hypotheses from a delivery | `project-dreaming` | `software-architect` |
| Evaluate a recorded hypothesis | `dream-evaluator` | `software-architect` |
| Record a run | `harness-tracer` | `meta-harness-agent` |
| Compare harness runs | `harness-evaluator` | `meta-harness-agent` |
| Propose a skill improvement | `meta-harness` | `meta-harness-agent` |

## Flow 1: initialize project memory when needed

Use this flow when an existing software project needs its technical memory initialized or repaired. For an empty new product, skip this flow and start with `run-upstream` in Flow 2.0. For multiple independent service repositories, run `memory-setup` separately from each project root before starting the product-level upstream workflow.

![Project Memory layers and Dream memory consolidation process](../assets/project-memory-dream-banner.png)

```text
/harness-kit:memory-setup
/harness-kit:memory-setup Run in autonomous mode.
```

By default, `memory-setup` reads the repository and proposes the structure, coverage, and main routes of the project memory. Approve the proposal to start building, or request changes to review a revised proposal. When explicitly invoked in autonomous mode, it builds and validates in one run. Both modes use `project-memory` for construction and verification.

For a targeted update or consolidation, invoke `/harness-kit:project-memory` directly. State the project path, selected documents or domain, desired outcome, allowed writes, and relevant evidence. For example:

```text
Update project memory for <project-path>, limited to <feature/domain>.
Inspect <changed-files> and reconcile the owning documentation.
Preserve unrelated content; report checks and remaining evidence gaps.
```

Choose the review mode explicitly when maintenance extends beyond an ordinary correction:

| Mode | Use when | Scope |
| --- | --- | --- |
| Targeted (default) | A feature, document, or correction changed | Selected questions and affected references |
| Consolidation | Memory needs reconciliation after observed changes or conflicts | Selected knowledge and its canonical owners |
| Full review | A complete audit, enrichment, or regeneration is explicitly requested | Every ADR, feature, and business document in the authorized scope |

Providing a directory does not request a full review. A read-only request produces findings without creating baselines or rewriting indexes. When initializing documentation, the expected baseline is:

- `docs/README.md`
- `docs/adr/ARCHITECTURE.md`
- `docs/adr/TESTS.md`
- `docs/business/intent.md`
- `docs/.digest.md`
- `docs/.graph.json`

Only `ARCHITECTURE.md` and `TESTS.md` are mandatory ADRs. Additional ADRs require an explicit request or necessary architecture decomposition under the document contract. Incremental consolidation may report unrelated missing baselines without creating them.

Execution follows six stages: select scope, ground knowledge, update canonical documents, consolidate once, curate the digest, then validate and synchronize.

### Dream: consolidate project memory

Dream describes the consolidation and curation inside this workflow. After grounding, compare selected claims, reconcile true duplicates and affected references, retain unresolved conflicts, and promote only grounded knowledge useful across future tasks into the digest. Preserve evidence, IDs, conditions, and the distinction between requirements, observations, and hypotheses.

Request consolidation after source changes invalidate documentation, conflicting claims appear, or an observed recurring mistake warrants a durable reminder. Name the affected domain and next task. Do not request a full repository scan for every edit. The default budget is one grounding pass and one consolidation pass per selected domain; a no-change result is valid.

Dream runs when the skill is invoked. It does not schedule background work or train model parameters. Graphs route to canonical documents; the digest provides compact orientation. Structural validation does not establish factual correctness or improved LLM accuracy.

The skill may write `docs/adr/**`, `docs/feature/**`, `docs/README.md`, `docs/.digest.md`, `docs/.graph.json`, and targeted root `README.md` edits. It must not read or modify `docs/harness-history/` or manage specification/workflow folders.

Expect changed paths, material corrections, digest promotions/demotions, checks actually run, and explicit gaps. Equivalent documents and dates stay unchanged; synchronize indexes only when affected. Report partial evidence coverage separately from blocked validation.

## Flow 2: upstream discovery and technical refinement (optional)

Use this flow for complex scenarios where business intent, domain boundaries, interacting rules, or technical decisions need refinement. Developers may skip this flow and invoke `tdd-orchestrator` directly when the requirement and acceptance criteria are clear enough for implementation guided by project memory.

### 2.0 Collaborative upstream orchestration: Run Upstream (`run-upstream`)

```text
/harness-kit:run-upstream
```

For multi-session product discovery, Lean Inception vision/MVP sequencing, PBB, and prototyping backed by persistent [`business-memory`](LONG-TERM-MEMORY.md#2-business-memory-business-memory--upstream-domain-truth), start with `run-upstream`. This is the product-level entry point for both new and existing products. Its Bootstrap creates or connects the Business Memory initiative, then it orchestrates phases `00` (Bootstrap) through `09` (Handoff), persists resumable progress in `00-project-status/changes/<change-id>.md` (`## UPSTREAM CHECKPOINT`), delegates backlog construction to `pbb-design` and prototyping to `ui-prototype`, and records the handoff and its authorized destination. The operator explicitly starts the next workflow. See [SHORT-TERM-MEMORY.md](SHORT-TERM-MEMORY.md) for Business Design and Scope Refinement artifacts.

For an existing product with multiple independent services, initialize or reconcile Project Memory in each service first when its technical context is missing or stale. Then invoke `run-upstream` once for the product or initiative. When Project Memory is already usable, start `run-upstream` directly. `business-memory` is coordinated by `run-upstream`; invoke it directly only for a specific retrieve, setup, consolidation, or sync operation rather than to facilitate product discovery.

In an interactive interview, the phase appears at the start of each question or evidence request. For example, `[Phase 01 - Discovery] Can you share a recent example of when this problem occurred?`

### 2.1 Business refinement: PBB Design

```text
/harness-kit:pbb-design
```

Provide the product or feature scope, business context, intended outcomes, and known constraints. The skill produces a Markdown backlog with `PBB-Contract: 2`, observable outcomes, commercial order, and evidence by Product Backlog Item (PBI).

At the end of discovery, the skill assesses prototypes when frontend scope is identified, a prototype is requested, or a prototype would answer a concrete discovery question. Generated prototypes live under the working package's `ui-prototype/` directory and are indexed in `PBB.md`. `run-upstream` imports the package and prototypes into Business Design. Frontend scope alone does not require generating one.

Use the traceability index to select PBIs and recover their sources and decisions before handing the scope to technical refinement. In interactive mode, the skill asks about decision-relevant gaps. Autonomous proposals remain provisional. Prior human answers, deferrals, and unknowns retain their original status.

### 2.2 Technical refinement: Scope Refinement

```text
/harness-kit:scope-refinement
```

Use the selected business scope and PBIs from the preceding step as input. Provide project paths, domain, business rules, constraints, and unresolved questions. Preserve the business intent and distinguish confirmed requirements from assumptions when deriving domain models, technical tasks, and test scenarios.

Interactive mode collects inputs and performs the refinement interview and verification gates. Autonomous mode receives variables from the orchestrator and runs the interview using generated recommendations without human pauses. Inspect consequential assumptions in the resulting specifications before relying on them.

Expected documents:

```text
docs/specs/{domain}/
├── 001-problem-space.md
├── 002-context-map.md
├── 003-*-tactical-design.md
└── 004-*-test-scenarios.md
```

Once invoked, the skill runs its document phases sequentially. Before proceeding to Flow 3, confirm that tactical tasks and test scenarios cover the selected business outcomes and constraints. Optional use of this flow does not waive the specification inputs required by the autonomous backlog loop.

To review a feature before implementing it, describe what you want to learn and optionally choose low (wireframe), medium (styled), or high (polished) visual fidelity. If omitted, the skill asks before generating files. Low defaults to static; medium and high can use a scripted click-through for flow review. Ask explicitly if you want working behavior rather than fixed screens or simulated outcomes.

```text
/harness-kit:ui-prototype Generate a low-fidelity wireframe of a Game Boy–style Tetris screen showing the board, score, and controls.
/harness-kit:ui-prototype Generate a medium-fidelity scripted checkout click-through showing a sample cart, shipping form, and fixed order confirmation.
```

To turn supplied screens into a specification for `developer-frontend`, attach them and request reading:

```text
/harness-kit:ui-prototype Read the attached checkout screens for frontend implementation. Identify missing information.
```

If you provide both a feature description and a mockup without asking for a specific output, the skill asks whether to generate or read before producing anything. The existing `/harness-kit:read-ui-prototype` command remains read-only and continues to work for existing callers. Production implementation follows in Flow 3.

## Flow 3: implement with TDD

```text
/harness-kit:tdd-orchestrator
```

For direct interactive use, provide the project path, requirement, acceptance criteria, and constraints. Prior Flow 2 documents are not required for a clear, bounded task: the TDD workflow derives tests from the requirement.

Use project memory to guide architecture, conventions, test commands, and implementation paths: start with `docs/.digest.md`, use the Project Memory Graph (`docs/.graph.json`) and the relevant feature's source and test routes, then consult owning ADRs and source files as needed. Check stale or conflicting guidance against current evidence. Memory guides implementation; the current requirement defines the requested behavior.

Autonomous invocation requires the feature ID, domain, project paths, selected tasks, tactical design, and pre-specified test scenarios. Reuse existing specifications when they cover the task. Resolve material requirement gaps before implementation; use Flow 2 when the complexity warrants it.

Execution contract:

1. RED: derive tests from the requirement in interactive mode, or from pre-specified scenarios in autonomous mode. Prove new tests fail for the expected reason and verify any reused coverage.
2. GREEN: implement the smallest code that passes.
3. REFACTOR: improve structure while keeping tests green.
4. Validate: run required targeted and regression checks.
5. In interactive mode, review each worked project and feature with `project-dreaming` after final validation, then invoke `project-memory` when applicable. Evaluate recorded hypotheses in a separate operator session.

If tests fail unexpectedly, route diagnosis to `developer-debugging`. That agent proves root cause and hands off; it does not implement the final fix.

Autonomous TDD follows the caller's reporting contract and keeps console output minimal. The autonomous orchestrator supplies the `docs/specs/{domain}/TDD-OUTPUT.json` contract.

Both modes consult the selected feature's `## RED guidance` before writing tests. Check applicability, current sources, and equivalent coverage. In autonomous mode the tactical design and existing scenario IDs still govern the work. The optional `orientation_use` field records decisions when observed.

In the autonomous backlog loop, final project-memory synchronization belongs to the orchestrator's memory phase. Do not interpret a successful TDD output as proof that documentation or runtime acceptance checks are complete.

### Review a development episode between tasks

```text
/harness-kit:project-dreaming
Project: /path/to/owning/project
Feature: feature:sdk_diagnose
Evidence: src/diagnose/__tests__/DiagnoseService.test.ts, "reuses the trace ID reserved for a retry"
```

After final validation in interactive TDD, review each worked project and feature once. In the autonomous loop, Memory runs Dreaming for features accepted in Phase C. Provide the session or episode ID, project-relative test and event locators, decisions, and command/results when available; include related rework attempts. A known trigger, review classification, observed impact, and scheduled future task help prioritize inspection but are not required. One verifiable episode can support zero, one, or several distinct falsifiable test-selection, ordering, or reuse hypotheses. Use `no_hypothesis` with inspected sources and a specific reason when evidence shows no testable decision; use `incomplete` when a necessary source or owner cannot be verified. Keep review limited to task sources and targeted feature/queue checks for deduplication. Use the returned hypothesis ID to start an independent evaluation when appropriate.

For a recorded candidate, use the ID in the Dreaming report or inspect `docs/harness-history/learning/active/<id>.md` in the owning project. If the report says `no_hypothesis`, there is no candidate to evaluate. If it says `incomplete`, supply the missing evidence or action before retrying Dreaming.

```text
/harness-kit:dream-evaluator
Project: /path/to/owning/project
Hypothesis: login-threshold-boundary
```

Dream Evaluator selects a distinct task, compares isolated TDD runs, and invokes Project Memory only for a supported publication or withdrawal. Reinvoke the evaluator with the same ID to resume an existing attempt or retry a validated publication.

Run the evaluation in a fresh session with the owning project and ID. A distinct applicable task is optional input. The evaluator selects one when possible and prepares the matched copies and independent checks. If a task, independent sessions, or comparable starting point is unavailable, it reports the missing prerequisite and keeps the candidate pending.

Inspect the evaluation and outcome in the hypothesis record. Validated guidance is published in the owning feature's `## RED guidance` section after verification. Published or refuted records are under `docs/harness-history/learning/archived/`. An inconclusive attempt records its evidence gap and any next trigger.

At release review, the project operator invokes `project-dreaming` with the owning project and release scope to [triage pending hypotheses and guidance](PROJECT-DREAMING.md#triage-at-release-review).

## Flow 4: review

Technical review:

```text
/harness-kit:the-grumpy-tech-lead
```

Use for concrete systemic risks: security, scalability, concurrency, data consistency, performance, maintainability, and architecture.

Adversarial validation:

```text
/harness-kit:adversarial-qa
```

Use against machine-readable specifications and implemented code. It tests boundaries, error handling, abuse cases, and demonstrated security weaknesses.

Both autonomous reviewers return scores in `[0.00, 1.00]`. Default threshold is `0.70`. HIGH/CRITICAL vulnerabilities fail adversarial validation regardless of score.

Read the configured thresholds from `docs/product/BOOTSTRAP-CONFIG.json` in the autonomous loop. A passing score does not replace required tests or clear unresolved findings by itself.

Review agents report findings. Route fixes back through the responsible developer agent and TDD workflow.

### Runtime acceptance QA

```text
/harness-kit:qa-orchestrator
```

Use when acceptance criteria need execution against a running application's supported interface. Provide the target, scope, acceptance criteria, authentication profile name when needed, and execution restrictions. Use TDD for unit-test work and the technical reviewer for static review.

The skill checks runner readiness, previews commands through its safety wrapper, and requires explicit confirmation before execution. Use the runner matching the controlling environment, such as `codex-cli` for Codex; do not silently switch providers. Keep credential values out of prompts and command arguments.

Use `hrns qa run` for a new execution, `hrns qa report --run <run-id>` to regenerate an existing run's report, and `hrns qa exploratory` to execute saved plans. Let the skill construct and confirm the exact command. Report runtime verdicts with evidence and coverage gaps.

## Flow 5: downstream delivery

```text
/harness-kit:run-downstream
```

Supply the change ID or an independent technical scope, the affected checkouts and repository restrictions. Start this invocation separately after upstream handoff. When starting inside a checkout, Bootstrap looks for its Business Memory pointer and asks for missing roots. It can save confirmed links before reporting a pending handoff.

Review the [route comparison](../../skills/run-downstream/templates/execution-selection.md). For a localized fix with existing tests, Direct may offer the fastest verification. Complete adds planning, backlog tracking and independent reviews, which can cost more than the extra assurance warrants. A small integration with unresolved design may benefit from Refined. An API change requiring coordinated frontend and backend acceptance may justify Complete.

Choose an eligible option by name or number, or explicitly delegate the choice. You can select an eligible alternative even when the recommendation differs. On Complete, Autonomous Orchestrator owns product state. Use resume to preserve it, and authorize reset explicitly after reviewing the existing state. Authorize deployment and Business Memory sync separately.

See [SDLC.md](SDLC.md).

## Flow 6: optimize the harness

Record a completed session:

```text
/harness-kit:harness-tracer
```

When invoked, `meta-harness-agent` routes to `harness-evaluator` at positive multiples of `5` traces unless an explicit meta-harness request takes priority. Trace count alone does not start a background evaluation.

Manual evaluation:

```text
/harness-kit:harness-evaluator
```

Candidate proposal after at least `3` traces and a current frontier:

```text
/harness-kit:meta-harness
```

Never promote a candidate without explicit human approval. See [META-HARNESS.md](META-HARNESS.md).

## Common mistakes

| Mistake | Correct action |
| --- | --- |
| Running full scope refinement for every small change | Use Flow 3 directly when the requirement is clear and project memory provides sufficient guidance |
| Starting implementation with material requirement gaps | Clarify the missing decisions; use Flow 2 for complex domain or scope questions |
| Treating `developer-debugging` as a fix implementer | Use it for diagnosis; route handoff to developer or architect |
| Inventing tests beyond approved autonomous scenarios | Update scope/specs first, then run TDD |
| Claiming success without test output | Run the applicable test suite and report evidence |
| Asking review agents to implement their findings | Route findings to responsible developer agent |
| Letting `project-memory` touch harness history | Use tracer, evaluator, or meta-harness agent |
| Treating Dream as automatic retraining or a full audit | Request bounded consolidation with named evidence and scope |
| Treating valid graphs or fresh dates as verified knowledge | Inspect evidence and preserve unresolved or stale status |
| Using adversarial review as proof of runtime acceptance | Run `qa-orchestrator` when acceptance behavior needs execution |
| Assuming fifth trace always creates a candidate | Fifth trace routes evaluation; candidate search requires explicit request |
| Applying a candidate immediately | Compare evidence and request human approval |

## Completion checklist

- [ ] Output matches approved scope and acceptance criteria.
- [ ] RED failure reason and subsequent passing checks are recorded for TDD work; refactoring preserves those checks when performed.
- [ ] Applicable regression and runtime acceptance checks pass, or unavailable checks and their impact are explicit.
- [ ] Review findings are resolved or explicitly recorded.
- [ ] Durable project memory reflects changed behavior or architecture.
- [ ] Memory changes preserve grounding and uncertainty; unchanged content was not rewritten solely to refresh dates.
- [ ] Harness trace records facts only when optimization evidence is desired.
