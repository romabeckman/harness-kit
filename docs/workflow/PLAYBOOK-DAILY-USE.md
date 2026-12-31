# HarnessKit: Daily Use Playbook

## Contents

- [Where to start for a new or existing project](#where-to-start-for-a-new-or-existing-project)
- [Decision guide](#decision-guide)
- [Flow 1: initialize project memory when needed](#flow-1-initialize-project-memory-when-needed)
- [Flow 2: initialize Business Memory when needed](#flow-2-initialize-business-memory-when-needed)
- [Flow 3: run upstream](#flow-3-run-upstream)
- [Flow 4: run downstream](#flow-4-run-downstream)
- [Flow 5: implement directly with TDD](#flow-5-implement-directly-with-tdd)
- [Flow 6: review](#flow-6-review)
- [Flow 7: optimize the harness](#flow-7-optimize-the-harness)
- [Common mistakes](#common-mistakes)

Practical routing guide for project skills and agents. Invoke only the smallest workflow that covers the task.

## Where to start for a new or existing project

Choose the entry point based on whether you need product discovery or project-level technical context. `Project Memory` is maintained inside each software project. `Business Memory` stores product and domain knowledge separately. `run-upstream` coordinates Business Memory, so it is the entry point for structuring product intent and an initiative.

| Situation | Start with | Then |
| --- | --- | --- |
| New product or project with no existing services or meaningful repository context | `run-upstream` directly | Let its Bootstrap create or connect the Business Memory initiative, then continue product discovery. `memory-setup` can wait until a repository has technical structure to document. |
| Existing service whose technical memory is missing, partial, or stale | `memory-setup` with `project` once per affected repository | [Initialize Project Memory](#flow-1-initialize-project-memory-when-needed), then use it in product discovery or delivery. |
| Existing product whose shared domain knowledge needs to be recovered from service repositories or business documents | `memory-setup` with `business` | [Initialize Business Memory](#flow-2-initialize-business-memory-when-needed), then use `run-upstream` for the initiative or `run-downstream` for a delivery. |
| Existing product that needs both levels of memory | `memory-setup` with explicit `both`, or `project` per affected repository followed by `business` | With `both`, setup reviews Project Memory for source repositories that lack it and includes all supplied sources in Business Memory discovery. |
| Existing product with usable memory for the task | `run-upstream` directly for product discovery | Bootstrap retrieves or resumes the Business Memory initiative and can consult project context when needed. |

Use `business-memory` directly for repository setup or knowledge maintenance. Use `run-upstream` to structure an initiative and capture product decisions.

## Decision guide

Choose the smallest skill that covers the task. Invoke it with `/harness-kit:<skill-name>` and provide the context in the last column. Agent names in the [workflow index](README.md#agent-routing) describe specialist responsibilities.

| Need | Skill | Provide |
| --- | --- | --- |
| Get help with installation, project setup, or skills | `help` | Your question and coding tool or project context |
| Initialize or reverse-engineer Project Memory or Business Memory | `memory-setup` | Choose `project` or `business`, or explicitly request `both`. See [Flow 1](#flow-1-initialize-project-memory-when-needed) for project inputs and [Flow 2](#flow-2-initialize-business-memory-when-needed) for workspace and source paths. |
| Retrieve or maintain business knowledge | `business-memory` | Business Memory root, domain or change, and requested operation. See [Flow 2](#flow-2-initialize-business-memory-when-needed) for setup. |
| Update technical project documentation | `project-memory` | Project root, affected feature or documents, and evidence. See [Flow 1](#flow-1-initialize-project-memory-when-needed). |
| Discover a product or resume an initiative | `run-upstream` | Product goal, Business Memory path, and change ID when resuming. See [Flow 3](#flow-3-run-upstream). |
| Build a business backlog | `pbb-design` | Problem, users, desired outcomes, and constraints. See [PBB working packages](SHORT-TERM-MEMORY.md#2-pbb-working-packages). |
| Refine technical scope and test scenarios | `scope-refinement` | Project paths, selected scope, rules, and unresolved decisions. See [Technical Working Memory](SHORT-TERM-MEMORY.md#3-technical-working-memory-scope-refinement-ddd). |
| Generate a prototype or analyze a supplied mockup | `ui-prototype` | Feature or screens, desired output, and preferred fidelity when generating |
| Analyze or compare supplied screens in read-only mode | `read-ui-prototype` | Screens or reference, target flow, and known interactions |
| Prepare delivery and choose a route | `run-downstream` | Change ID or independent scope, affected checkouts, and constraints. See [Flow 4](#flow-4-run-downstream). |
| Execute the complete delivery loop | `autonomous-orchestrator` | Authorized scope and project paths. Choose the Complete route through `run-downstream` when using downstream delivery. See [Flow 4](#flow-4-run-downstream). |
| Implement a clear backend, frontend, test, or infrastructure change | `tdd-orchestrator` | Project path, behavior, acceptance criteria, and constraints. See [Flow 5](#flow-5-implement-directly-with-tdd). |
| Review technical and architectural risk | `the-grumpy-tech-lead` | Change or code to review and relevant constraints. See [Flow 6](#flow-6-review). |
| Probe boundaries and security against specifications | `adversarial-qa` | Implementation and machine-readable specifications. See [Flow 6](#flow-6-review). |
| Run acceptance scenarios against an application | `qa-orchestrator` | Target, acceptance criteria, execution restrictions, and authentication profile name if needed. See [runtime acceptance QA](#runtime-acceptance-qa). |
| Derive test-selection hypotheses from a delivery | `project-dreaming` | Project, feature, and delivery evidence. See [episode review](#review-a-development-episode-between-tasks). |
| Evaluate a recorded hypothesis | `dream-evaluator` | Project and hypothesis ID in a fresh session. See [episode review](#review-a-development-episode-between-tasks). |
| Record a skill session | `harness-tracer` | Session and execution evidence. See [Flow 7](#flow-7-optimize-the-harness). |
| Compare recorded harness runs | `harness-evaluator` | Project and trace history. See [Flow 7](#flow-7-optimize-the-harness). |
| Propose an improvement to a skill | `meta-harness` | Project, trace evidence, and behavior to improve. See [Flow 7](#flow-7-optimize-the-harness). |

> **Internal skill.** Orchestrators such as `run-downstream` and other skills call `local-memory` to resolve, validate, and save authorized links between Business Memory and local project checkouts. Provide the Business Memory root and project paths to the workflow you are running.

> **Internal skill.** Orchestrators and other skills call `troubleshooting` to look up or record reusable diagnostics for shared failures. Report the symptom, affected component, and environment to the workflow you are running.

For an unknown failure that needs root-cause investigation, use the `developer-debugging` specialist.

## Flow 1: initialize project memory when needed

Choose `project` to initialize or rebuild the technical memory in one repository's `docs/`. Run from that repository or provide its `projectRoot`. Use [Flow 2](#flow-2-initialize-business-memory-when-needed) for shared domain knowledge.

![Project Memory layers and Dream memory consolidation process](../assets/project-memory-dream-banner.png)

```text
/harness-kit:memory-setup
/harness-kit:memory-setup Set up Project Memory for <project-root> in autonomous mode.
```

### Review the setup proposal

In interactive mode, `memory-setup` explains the two memory types and asks you to choose before collecting paths or inspecting repositories. If you supplied a type, it confirms the selection and proceeds. For `project`, discovery and proposal review are read-only. For `business` or `both`, see [what setup can write before approval](#flow-2-initialize-business-memory-when-needed).

Review the proposed documents, coverage matrix, and gaps. Approve to start construction, request revisions, or cancel. Request **read-only** or **proposal-only** to stop at the proposal with zero writes in either mode. An explicit autonomous request runs without review prompts when the required inputs are clear. At the end, check the report for structural validation results and evidence gaps separately.

See the [phased setup workflow](../../skills/memory-setup/SKILL.md) for the full procedure.

### Maintain existing Project Memory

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

`project-memory` selects the scope, grounds and updates canonical documents, consolidates once, curates the digest, then validates and synchronizes.

### Dream: consolidate project memory

Use `project-memory` to reconcile selected knowledge after changes or conflicts. Provide the project path, affected domain, and evidence. See [Dream: consolidate project memory](LONG-TERM-MEMORY.md#5-dreaming--experiential-learning) for when to request it, scope, and expected results.

## Flow 2: initialize Business Memory when needed

Choose `memory-setup` with `business` to build or reconstruct shared domain knowledge from existing software projects. Run from the product workspace (`entryRoot`) and supply the exact source checkout paths (`sourceProjects`) and any relevant business documents. Reuse a verified Business Memory repository. For a new one, use a dedicated directory directly under the workspace, such as `business-memory/`. In interactive mode, setup proposes a destination if needed. For autonomous setup, provide the destination (`businessRoot`) explicitly.

1. **Before proposal approval**, setup verifies or initializes the Business Memory orientation and the workspace `.local-memory.toml`. It verifies the supplied checkouts and records local mappings in the workspace and each checkout. Read-only or proposal-only setup lists these actions in the proposal and skips the writes.
2. **At proposal review**, check coverage across the applicable Business Memory areas (`00`–`05`). Check which claims are backed by business documents, which behaviors were observed in code, and which claims are hypotheses. Code-derived rules require explicit human confirmation. Follow the [setup review steps](#review-the-setup-proposal).
3. **After approval**, `business-memory` populates the agreed content. Setup validates navigation and checks that each local mapping matches a canonical `00-project-status/projects/<id>.md` record. Use the Business Memory path in [Flow 3](#flow-3-run-upstream) when you are ready to plan an initiative.

```text
/harness-kit:memory-setup Set up Business Memory in business-memory/ from storefront/, catalog-api/, and orders-api/.
```

For repository scaffolding alone, invoke `business-memory` with the `setup` operation and the destination path. For a new product initiative, `run-upstream` can initialize the authorized Business Memory location during Bootstrap.

See [Business Memory setup and repository layout](LONG-TERM-MEMORY.md#2-business-memory-business-memory--upstream-domain-truth).

### Work from the product workspace

For a product with several repositories, open your coding agent in their common parent folder. In this e-commerce example, `ecommerce/` is the workspace. Business Memory is a separate checkout, and each application or service keeps its own Project Memory in its `docs/` folder.

Keep Business Memory and independent service checkouts as sibling directories under the workspace. When linking a checkout separately from `memory-setup`, supply the workspace root as `--entry-root` so the workspace `.local-memory.toml` records the reverse project mapping. If the workspace root itself is the project being linked, Business Memory may be its direct-child directory and both mappings stay in the same cache.

```mermaid
flowchart TB
    workspace["ecommerce/ · Open your coding agent here"]
    memory["business-memory/ · Product decisions"]

    subgraph storefront["storefront/ · Web application"]
        storefrontDocs["docs/ · Project Memory"]
    end
    subgraph catalog["catalog-api/ · Catalog service"]
        catalogDocs["docs/ · Project Memory"]
    end
    subgraph orders["orders-api/ · Orders service"]
        ordersDocs["docs/ · Project Memory"]
    end

    workspace --> memory
    workspace --> storefront
    workspace --> catalog
    workspace --> orders
```

From `ecommerce/`, use `run-upstream` with `business-memory/` to plan guest checkout. After handoff, invoke `run-downstream` with the change ID and the two affected checkouts, `storefront/` and `orders-api/`. In the same workspace, use `tdd-orchestrator` with the path of a checkout for a bounded fix, or `business-memory` with the business checkout and topic for a lookup.

If you open the agent inside a single checkout, give it read access to the Business Memory and sibling repositories it needs to consult. Provide their paths explicitly and grant write or execution access where the task requires it. See [cross-repository context and local links](LONG-TERM-MEMORY.md#4-progressive-disclosure--graph-routing).

## Flow 3: run upstream

Use `run-upstream` when a new initiative or a significant change needs shared decisions about the problem, desired outcomes, or scope. Start with the business or product participants who can explain the need and validate priorities. Bring software architects in when feasibility, dependencies, or technical constraints could change the scope. The same person can cover several roles, or a different team can take over at handoff.

```text
/harness-kit:run-upstream Define guest checkout for the e-commerce product. Use business-memory/ and focus on reducing friction for first-time buyers.
```

Provide the Business Memory path, the goal, known constraints, and the change ID if resuming. Start interactively when participants need to agree on decisions. Use [PBB Design](SHORT-TERM-MEMORY.md#2-pbb-working-packages) to detail a backlog or [prototyping](SHORT-TERM-MEMORY.md#backlog-package-and-linked-prototypes) to answer a concrete UX question. See the [upstream phases and facilitation guide](SDLC.md#2-upstream-orchestration-run-upstream) for the full workflow.

**Where upstream ends.** At handoff, upstream records the selected scope, supporting evidence, open decisions, and authorized next step in the Business Memory change record. It reports the change ID and ends. If the next step is downstream, share that ID with the technology team so they can start [Flow 4](#flow-4-run-downstream) in a separate invocation. For other handoff targets, follow the next step reported by upstream.

### Recommended session boundary

Run `run-upstream` and `run-downstream` in separate agent sessions (chats). After upstream saves the handoff, open a new session for downstream and provide the change ID, Business Memory path, affected project paths, and delivery constraints. Downstream retrieves the recorded scope and decisions from persistent memory. This keeps its context focused on technical delivery and reduces carryover from exploratory discussion. Separate sessions are a recommendation, not a prerequisite for execution.

## Flow 4: run downstream

Use `run-downstream` when a software architect, developers, or another member of the technology team is ready to turn a change into a delivery. Architects help resolve design and integration decisions. Developers and the rest of the technology team assess implementation, tests, and delivery constraints. Bring business or product participants back when an open decision changes the agreed scope or acceptance criteria.

```text
/harness-kit:run-downstream Deliver change:<id> from business-memory/ for storefront/ and orders-api/.
```

Provide the change ID, Business Memory location, affected checkouts, and delivery constraints. For independent technical work, provide the authorized scope and affected checkouts directly. If a linked upstream handoff is incomplete, the operator decides whether to accept the disclosed risks and authorize a defined scope or return to upstream.

Downstream validates the intake, compares the **Direct**, **Refined**, and **Complete** routes, and asks the operator to choose or delegate the choice. When technical design or test scenarios need clarification, follow the [technical refinement guide](SHORT-TERM-MEMORY.md#3-technical-working-memory-scope-refinement-ddd). Downstream ends by reporting delivery evidence and pending gaps, or the blocker and next action if the work cannot proceed. See [downstream orchestration](SDLC.md#3-downstream-orchestration-run-downstream) for route selection and reconciliation.

### Review non-functional requirements before choosing a route

During Analysis, downstream compares approved business constraints and shared contracts with each affected project's architecture, code, and tests. Review security, performance, reliability, and observability when they affect the change. For each applicable constraint, identify the existing policy or approved target, what is still open, and how the team can verify it. Bring unresolved product rules to the business owner and resolve structural decisions with the responsible technical owner before starting the affected work.

For a new `GET` filter, check who can read the data, whether the filter preserves that access boundary, and which pagination and response time requirements already apply. If established patterns cover the change and the team knows how to verify it, choose **Direct** and pass those constraints to TDD. If the constraints are clear but their implementation needs design, **Refined** uses `scope-refinement` to turn them into technical tasks and test scenarios before TDD. Use **Complete** when coordinated delivery, material integration risk, or mandatory independent review calls for it. A performance target needs measured evidence under the agreed conditions.

**Risk of skipping the handoff.** When upstream names `run-downstream` as the next step, invoke it with the reported change ID before implementing. Upstream records the selected scope and decisions in Business Memory. Downstream checks the handoff revision, reads the approved scope and shared contracts, and compares them with each project's technical context. Going straight to TDD can leave those decisions out of the implementation and Project Memory can remain out of date. A passing test suite can still reflect the previous scope.

Downstream records each phase as it completes or pauses. For a verified active linked change in a writable session, it automatically syncs the phase summary, working attachments, validated `PASS` test scenarios (`03-product/testing/<scope>.md`) and final delivery checkpoint through `business-memory` ([linked memory sync](../../skills/run-downstream/references/phase-records.md#linked-memory-sync)). Structural consolidation (`04-architecture/`, `01`–`05`), archival, deployment and Git writes remain separately authorized or outside the workflow. The technical record, specifications and Project Memory hold the implementation details. For example, an architect can save the GET filter design and test scenarios during Analysis and hand them to a developer for a later session. To stop before implementation, request analysis with authorized refinement and specify where to save it.

```text
/harness-kit:run-downstream Analyze change:<id> for catalog-api/. Refine only if needed and save the technical handoff in catalog-api/. Update the change with a brief phase summary and a link to the handoff. Stop before implementation.
```

To resume, give `run-downstream` the same change ID and the technical record path. It verifies scope, revisions and route authority before reusing the analysis. See [downstream intake and reconciliation](SDLC.md#3-downstream-orchestration-run-downstream).

## Flow 5: implement directly with TDD

Use `tdd-orchestrator` directly for a bug fix or a feature with clear behavior and acceptance criteria. You can start it from the project checkout or name the target checkout from the product workspace. Both `run-upstream` and `run-downstream` can support larger initiatives, and this flow can reuse their decisions or specifications when available. For independent work with an agreed scope, start here directly. For an upstream change whose handoff targets downstream, start with [Flow 4](#flow-4-run-downstream) so the approved business context carries into delivery.

```text
/harness-kit:tdd-orchestrator In orders-api/, reject checkout requests with an empty cart. Return HTTP 400 and cover the behavior with a regression test.
```

### Refine complex scope when needed

Use `scope-refinement` when open decisions affect what to build or test. Examples include unclear ownership of a domain rule, a new integration contract, or unspecified behavior when a dependency fails. If the relevant Project Memories and acceptance criteria already settle these questions, invoke `tdd-orchestrator` directly, even for a complex change across several services. See [Technical Working Memory](SHORT-TERM-MEMORY.md#3-technical-working-memory-scope-refinement-ddd).

When a change needs refinement across services, run `scope-refinement` from the product workspace with the paths of all affected checkouts. Refine the change as a whole to define each service's responsibilities, integration points, API or event contracts, and test scenarios within and across services. Pass that design and those scenarios to `tdd-orchestrator`.

In the e-commerce workspace, a change to guest checkout can go straight to TDD when `storefront/`, `catalog-api/`, and `orders-api/` already have documented responsibilities and contracts, and the acceptance criteria specify the new behavior. If the team still needs to decide who owns price validation or what checkout does when the catalog is unavailable, refine those decisions first.

### How the TDD Orchestrator develops and uses memory

`tdd-orchestrator` is the main development engine for direct work and for implementation inside downstream delivery. It coordinates writing and running tests, implementing production code, and verifying the result.

Project Memory steers implementation with each repository's architecture constraints, test commands, feature code, and existing tests. When several checkouts are involved, the orchestrator uses the relevant Project Memory in each one. This lets it reuse established decisions and get to implementation with less discovery. It starts with `docs/.digest.md` and `docs/.graph.json`, then follows the routes to the relevant feature, ADRs, and any applicable `## RED guidance`. The current task supplies the behavior to implement.

1. **RED** — Turn acceptance criteria or supplied test scenarios into executable tests. Verify that new tests fail for the expected reason.
2. **GREEN** — Write the smallest production code change that makes the tests pass.
3. **REFACTOR** — Improve the implementation while keeping the tests passing.
4. **Validate** — Run the applicable regression checks and report the commands, results, and any gaps. If a test fails unexpectedly, route the diagnosis to `developer-debugging`.

After successful validation in interactive mode, the orchestrator reviews the delivery episode and requests Project Memory updates when applicable, so later tasks can find the verified behavior and relevant code or tests. In autonomous delivery, the caller owns the final memory update. See the [development cycle and memory integration](SDLC.md#development--quality-cycle).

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

## Flow 6: review

Choose the review that answers the open question about an implementation. Use technical review for architecture and maintainability, adversarial QA for behavior at the boundaries of the specification, and runtime QA for acceptance criteria that need evidence from a running application. A delivery can call for more than one review.

| Review | Invoke | Provide and expect |
| --- | --- | --- |
| Technical review | `/harness-kit:the-grumpy-tech-lead` | Provide the change, affected checkouts, and architecture constraints. Expect findings on risks such as concurrency, data consistency, performance, or maintainability. |
| Adversarial validation | `/harness-kit:adversarial-qa` | Provide the implementation and its machine-readable specifications. Expect a verdict with evidence about boundary conditions, error handling, and contract gaps. |

For the Complete delivery route, the autonomous orchestrator runs the review gates and uses the thresholds configured in `docs/product/BOOTSTRAP-CONFIG.json`. For fixes, take the findings and their evidence back to [Flow 5](#flow-5-implement-directly-with-tdd), or follow the retry route if the autonomous loop is managing delivery. See [quality gates](README.md#quality-gates) and the [complete delivery route](SDLC.md#complete-route-autonomous-orchestrator).

### Runtime acceptance QA

Invoke `/harness-kit:qa-orchestrator` when acceptance criteria need to be checked through a supported interface of the running application. Provide the target, scope, acceptance criteria, execution limits, and the authentication profile name if needed. Review the proposed execution and confirm it before the run. Expect a verdict with observed evidence and coverage gaps. See the [daily QA playbook](../../sdk/docs/PLAYBOOK-DAILY-QA.md) for runner setup, execution, and reporting.

## Flow 7: optimize the harness

Use this flow when evidence from completed sessions suggests a recurring problem in how a skill runs, such as repeatedly loading unnecessary context or missing a useful source. Start with the evidence you have and choose the next step.

| Goal | Invoke | Provide and expect |
| --- | --- | --- |
| Record what happened in a session | `/harness-kit:harness-tracer` | Provide the skill, task, observed execution, and outcome. Expect a trace that can support later comparison. See [Record a trace](META-HARNESS.md#record-a-trace). |
| Compare past runs | `/harness-kit:harness-evaluator` | Provide the project and its trace history. Expect scores and a comparison of skill chains on comparable work. See [Evaluate history](META-HARNESS.md#evaluate-history). |
| Propose a change to a skill | `/harness-kit:meta-harness` | Provide the behavior to improve, at least three traces, and a current frontier. Expect a candidate and the evidence behind it. See [Propose an improvement](META-HARNESS.md#propose-an-improvement). |

Evaluate a candidate against the baseline before asking for explicit human approval to promote it. See the [promotion rule](META-HARNESS.md#promotion-rule). For routing through `meta-harness-agent`, see [agent routing](META-HARNESS.md#agent-routing).

## Common mistakes

| Mistake | What to do |
| --- | --- |
| Keeping Business Memory inside one service's `docs/` | Use a dedicated Business Memory repository for the product or domain. Keep technical knowledge in each service's Project Memory. See [Flow 1](#flow-1-initialize-project-memory-when-needed) and [Flow 2](#flow-2-initialize-business-memory-when-needed). |
| Assuming upstream starts downstream automatically | Use the change ID reported at handoff to start `run-downstream` separately. If the handoff is incomplete, the operator can authorize a defined scope after reviewing the risks or return to upstream. See [Flow 3](#flow-3-run-upstream) and [Flow 4](#flow-4-run-downstream). |
| Refining every change that touches several services | Start directly with TDD when Project Memory and the acceptance criteria already settle responsibilities, contracts, and expected behavior. Use `scope-refinement` when open decisions affect what to build or test. See [Flow 5](#flow-5-implement-directly-with-tdd). |
| Coding while a decision that affects acceptance is still open | Take product decisions back to upstream and technical design decisions to `scope-refinement`. For autonomous work, update the approved scenarios before implementing behavior outside them. See [technical refinement](#refine-complex-scope-when-needed). |
| Treating a diagnosis or review verdict as a fix | Give the findings and supporting evidence to the developer and use the TDD workflow to implement and verify the correction. See [Flow 5](#flow-5-implement-directly-with-tdd) and [Flow 6](#flow-6-review). |
| Reporting completion without execution evidence | Record the test commands and results. When acceptance depends on behavior in a running application, use [runtime acceptance QA](#runtime-acceptance-qa). |
| Treating a valid graph or a recent edit as proof that Project Memory is accurate | Verify material claims against current evidence and request bounded consolidation for the affected scope. See [Dreaming & Experiential Learning](LONG-TERM-MEMORY.md#5-dreaming--experiential-learning). |
| Using Project Memory to maintain harness traces or promoting an unevaluated candidate | Use the [harness optimization flow](#flow-7-optimize-the-harness) for traces and candidate proposals. Compare the candidate against the baseline and get explicit human approval before promoting it. |
