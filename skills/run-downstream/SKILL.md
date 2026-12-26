---
name: run-downstream
description: Prepare development from a Business Memory handoff or independent scope, guide architecture decisions, compare delivery routes for operator selection and reconcile results. Use for technical analysis and execution. Route product discovery and UX validation to run-upstream.
---

Apply [workflow responsibilities](../shared/workflow-boundaries.md) on entry, resume and intent changes. Run interactively. Identify analysis, start or resume. For analysis only, keep work read-only unless the operator authorizes saving analysis or producing refinement artifacts. End with the analysis handback. Analysis authority never authorizes implementation.

Load references at the step that uses them. Reuse unchanged guidance within the session. Preserve all required checks on entry, resume and scope changes.

1. **00 Preparation.** Apply [bootstrap and intake](references/bootstrap.md) in order. Verify workspace, origin (`change:<id>` or independent scope) and missing-change/bare-invocation handling before technical work.
2. **01 Analysis (Technical Discovery).** Run mandatory, proportional [Technical Discovery and macro architecture](references/architecture.md) through its Exit Gate (`ARCHITECTURE.md: approved` or local summary) and slice split (`app` vs. `infra/platform`). Close Analysis with the [analysis handback](references/phase-records.md#analysis-handback). STOP at each pending operator decision.
3. **02 Design (Internal Code Architecture, Path Selection & Pre-dev Spec).** Apply [Internal Code Design & Tactical Specification](references/design.md): proportionally decide internal architectural style (e.g., Layered, Hexagonal, Clean, Onion, DDD; Frontend FSD, Feature-Based, Clean Frontend), folder layout, dependency rules and engineering best practices — persisting a `planned` `docs/adr/ARCHITECTURE.md` and `docs/adr/TESTS.md` via `project-memory` (or fast-passing brownfield inheritance) — then [compare and select the delivery path (`Refined` vs. `Direct` fast-path)](references/selection.md) and run interactive `scope-refinement` (`003`/`004`/UX) when `Refined`.
4. **03 Execution (Development & Review).** Require development authority, verified path choice and completed `02 Design` gate. Apply [development (`tdd-orchestrator` / `developer-devops`) and Code Review](references/execution.md).
5. **04 Testing.** Execute human-like runtime tests via sub-agents (API/`curl`, browser UI, CLI/smoke) with explicit operator permissions per [Testing](references/testing.md). Report limitations honestly and route bugs back to TDD/DevOps with operator confirmation.
6. **05 Reconciliation.** Apply [delivery reconciliation](references/execution.md#reconciliation) using observed results. Preserve outstanding decisions and cite affected PBIs or tasks.

Use the [participant messages](templates/participant-messages.md) for every transition and material decision. Report observed progress. Wait for the operator before expanding the authorized scope, destinations or execution policy.

Apply [phase records](references/phase-records.md) before advancing, pausing or ending each phase and after each returned execution slice. Never use a cached path as authority. Use `local-memory` for separately authorized cache updates. For Business Memory-linked runs (active `change:<id>` or process-scoped via `02-processes/<scope>/`), apply [linked memory sync](references/phase-records.md#linked-memory-sync) automatically through `business-memory`; route separately authorized structural consolidation (`04-architecture/`, `01`–`05`, `archive`) through `business-memory` as well, and keep Git writes out of scope.

On any recurring environment, configuration, setup, integration or shared tooling failure during phases `00`–`05` (e.g., local Python `.venv`, env vars, toolchain setup), invoke [troubleshooting](../troubleshooting/SKILL.md) in **interactive mode** as a cross-cutting aid (lookup first; record reusable diagnostics only when they pass its admission gates and with write authority). Keep this non-blocking: never alter phase status, approval gates or delivery state based on troubleshooting persistence.
