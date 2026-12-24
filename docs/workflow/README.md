# 📖 HarnessKit: Workflow Documentation

User guide for HarnessKit skills and specialist agents.

A skill provides instructions for a task; an agent carries out a specialist role. These guides explain how to invoke them in your AI coding tool with the HarnessKit plugin installed. For terminal commands beginning with `hrns`, use the separate [CLI Daily Use Playbook](../../sdk/docs/PLAYBOOK-DAILY-USE.md).

The source of truth for exact behavior is each file under `skills/*/SKILL.md` and `agents/*.md`.

> [!TIP]
> Developers can invoke `tdd-orchestrator` directly for clear, bounded work, using project memory for implementation guidance. For complex scenarios, optionally refine business scope with `pbb-design`, then technical scope with `scope-refinement`. This direct path does not remove specification requirements inside the autonomous backlog loop.

## Start here

| Goal | Guide |
| --- | --- |
| Understand the end-to-end Agentic SDLC, memory routing, and execution guardrails | [SDLC.md](SDLC.md) |
| Understand Long-Term Memory (`business-memory` + `project-memory`) | [LONG-TERM-MEMORY.md](LONG-TERM-MEMORY.md) |
| Understand Short-Term Working Memory (`pbb-design`, `scope-refinement`, and `docs/product/`) | [SHORT-TERM-MEMORY.md](SHORT-TERM-MEMORY.md) |
| Choose and invoke skills for daily work | [PLAYBOOK-DAILY-USE.md](PLAYBOOK-DAILY-USE.md) |
| Record and improve harness behavior | [META-HARNESS.md](META-HARNESS.md) |
| Turn lessons from a delivery into tested guidance for future work | [PROJECT-DREAMING.md](PROJECT-DREAMING.md) |

## Skill groups

### Foundation

| Skill | Use when | Primary output |
| --- | --- | --- |
| `help` | Get practical guidance on installation, project workflows, or skill selection | Steps and links to the relevant README or workflow guide |
| `memory-setup` | Initialize or reverse-engineer `project-memory` (`project`), `business-memory` (`business`), or `both` from existing repos and docs | Macro proposal + coverage matrix and validated memory built via `project-memory` and/or `business-memory` + `local-memory` |
| `business-memory` | Maintain persistent upstream business-domain memory across products | Canonical domain records (`00`–`05`), the `UPSTREAM CHECKPOINT`, and Macro, Scope, and Initiative Graphs |
| `project-memory` | Create, update, or consolidate evidence-backed project documentation | Canonical ADRs/features, navigation, digest, and routing graph; targeted root README edits |
| `pbb-design` | Optionally refine business intent before technical design | Markdown backlog with `PBB-Contract: 2`, evidence, commercial order, and decisions by PBI |
| `scope-refinement` | Optionally refine complex scope into DDD design and executable scenarios; required in the autonomous planning phase | `docs/specs/{domain}/001-*` through `004-*` |
| `tdd-orchestrator` | Implement a clear interactive requirement or pre-specified autonomous scenarios through RED, GREEN, and REFACTOR | Code, tests, validation evidence, and autonomous `TDD-OUTPUT.json` |

### Orchestration and UI

| Skill | Use when | Primary output |
| --- | --- | --- |
| `run-upstream` | Orchestrate collaborative, resumable upstream discovery, Lean Inception vision/MVP sequencing, PBB, and prototyping | Progressive updates in `business-memory` (`00-project-status/changes/<id>.md` `UPSTREAM CHECKPOINT` and `01`–`05`), published backlogs under `00-project-status/pbb/` and prototypes under `03-product/design/prototypes/`, and authorized handoffs |
| `run-downstream` | Validate technical intake and workspace, choose a delivery route, and reconcile evidence | Confirmed route and delivery evidence |
| `autonomous-orchestrator` | Execute the complete delivery route with persisted phases and review gates | Product state under `docs/product/` |
| `local-memory` (internal) | Called by orchestrators and other skills to resolve and save authorized checkout links | Local `.local-memory.toml` files |
| `troubleshooting` (internal) | Called by orchestrators and other skills to look up or record diagnostics for shared failures | Applicable checks and reusable diagnostic records |
| `ui-prototype` | Try a feature before implementation, or analyze a supplied mockup | Static, scripted, or explicitly functional local prototype, or a structural frontend specification |
| `read-ui-prototype` | Use the existing read-only entry point for supplied screens or frames | Semantic UI specification for `developer-frontend` |

### Quality gates

| Skill | Use when | Primary output |
| --- | --- | --- |
| `the-grumpy-tech-lead` | Review systemic architecture, security, performance, and maintainability risks | Socratic review or `TL.json` |
| `adversarial-qa` | Probe boundaries, failures, and security against machine-readable specs | QA verdict or `QA.json` |
| `qa-orchestrator` | Execute acceptance scenarios against a running application's supported interfaces | Runtime verdicts, evidence, reports, and coverage gaps through `hrns qa` |

Runtime acceptance QA requires runner readiness, a command preview, and explicit execution confirmation under that skill's contract. Technical review, adversarial review, and runtime acceptance provide different evidence; none replaces the others automatically.

### Harness optimization

| Skill | Use when | Primary output |
| --- | --- | --- |
| `harness-tracer` | Record one completed skill session | `docs/harness-history/traces/session-*/` |
| `project-dreaming` | Review selected project episodes between tasks | Hypotheses and their origin evidence |
| `dream-evaluator` | Independently evaluate a named hypothesis on request | Paired comparison, decision, and verified publication or withdrawal |
| `harness-evaluator` | Score accumulated traces and compare skill chains | `docs/harness-history/pareto-frontier.md` |
| `meta-harness` | Propose one evidence-backed skill improvement | `docs/harness-history/candidates/vNNN/` |

## Agent routing

| Agent | Responsibility | Must not do |
| --- | --- | --- |
| `software-architect` | DDD, architecture, scope refinement, planning, memory | Implement production code |
| `developer-backend` | APIs, services, persistence, backend tests | Own frontend or infrastructure work |
| `developer-frontend` | UI implementation, accessibility, client performance | Invent visual requirements absent from specs |
| `developer-qa` | Test strategy and test implementation | Implement product features |
| `developer-devops` | CI/CD, containers, infrastructure, observability | Implement business logic or deploy without rollback plan |
| `developer-debugging` | Evidence-based root-cause investigation | Implement the final fix |
| `harness-tech-lead` | Autonomous systemic review | Implement reviewed changes |
| `harness-qa` | Autonomous adversarial validation | Replace implementation agents |
| `meta-harness-agent` | Route tracing, evaluation, and skill optimization | Modify active skills without approval |
| `cto` | Route business discovery through PBB, then autonomous delivery when requested | Perform tactical implementation or start delivery for analysis-only requests |

## Core artifact boundaries

- `project-memory` owns durable project documents and their derived indexes. Its Dream-inspired consolidation reconciles selected evidence and curates the digest during an invocation; it does not retrain models or schedule background work. It must not touch `docs/harness-history/` or manage `docs/specs/` and `docs/workflow/`.
- `business-memory` owns persistent upstream domain knowledge (`01`–`05`) and `change` continuity (`00-project-status/changes/`). `run-upstream` orchestrates collaborative discovery through those canonical records without creating standalone upstream state folders or files.
- `pbb-design` defines business scope without designing architecture. Pass validated decisions, provisional assumptions, and open questions explicitly into technical refinement.
- `scope-refinement` owns specification documents created during its four DDD phases.
- `run-downstream` coordinates technical delivery. `autonomous-orchestrator` owns product state on the complete route.
- `harness-tracer`, `harness-evaluator`, and `meta-harness` own traces and skill evaluation history. `project-dreaming` owns proposals in `docs/harness-history/learning/`; `dream-evaluator` records evaluations and publication outcomes there. `tdd-orchestrator` reads published guidance from the routed feature and `project-memory` owns its canonical publication.
- Human approval is required before a meta-harness candidate replaces an active skill.

Project-memory consolidation maintains project knowledge. Meta-harness evaluates and proposes changes to skill instructions using session traces. Keep these responsibilities and evidence stores separate.

## From PBB to planning

In the [PBB example](../../skills/pbb-design/references/output-contract.md#example),
`PBI01` describes showing the level of classified courses in the list.
`S01` supports the outcome and `Q01` confirms commercial rank 1.
`PBI01` is ready for refinement. `PBI02` has confirmed rank 2, while
`Q02` leaves the filter's behavior for unclassified courses deferred.

The skill-driven Bootstrap can group `PBI01` into an operational feature
such as `F001` and records the mapping for Planning. The feature has its own
operational priority and dependencies. Planning uses the PBI's result and
evidence, carries the decisions that affect the selected feature, and keeps the
filter rule pending. Autonomous implementation still requires the `003` and
`004` specifications.

Resume an existing project with its current backlog. For a business backlog
without the contract marker, use its section headings and keep unknowns
explicit. An explicit upgrade uses available evidence and preserves the
original until the revised document is checked.

## Readiness checklist

- [ ] Identify whether the task needs documentation, design, implementation, validation, or optimization.
- [ ] Select the narrowest matching skill and agent.
- [ ] Provide exact project paths, domain, acceptance criteria, and constraints.
- [ ] Preserve repository rules; skill instructions do not override user or repository policy.
- [ ] Require executed test evidence before accepting implementation work.
