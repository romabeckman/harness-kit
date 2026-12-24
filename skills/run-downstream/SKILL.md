---
name: run-downstream
description: Prepare development from a Business Memory handoff or independent scope, guide architecture decisions, compare delivery routes for operator selection and reconcile results. Use for technical analysis and execution. Route product discovery and UX validation to run-upstream.
---

Apply [workflow responsibilities](../shared/workflow-boundaries.md) on entry, resume and intent changes. Run interactively. Identify analysis, start or resume. For analysis only, keep work read-only unless the operator authorizes saving analysis or producing refinement artifacts. End with the analysis handback. Analysis authority never authorizes implementation.

Load references at the step that uses them. Reuse unchanged guidance within the session. Preserve all required checks on entry, resume and scope changes.

1. **00 Preparation.** Apply [bootstrap and intake](references/bootstrap.md) in order. Verify workspace, origin (`change:<id>` or independent scope) and missing-change/bare-invocation handling before technical work.
2. **01 Analysis (Technical Discovery).** Run mandatory, proportional [Technical Discovery and project architecture](references/architecture.md) through its Exit Gate (`ARCHITECTURE.md: approved` or local summary), then [compare and recommend the execution path (`Refined` vs. optional `Direct` fast-path) and `infra/platform` slices](references/selection.md). Close Analysis with the [analysis handback](references/phase-records.md#analysis-handback). STOP at each pending operator decision.
3. **02 Execution (Pre-dev Spec, Development & Review).** Require development authority and the verified choice. Apply [pre-dev specification (`scope-refinement` `003`/`004`/UX when `Refined`), development (`tdd-orchestrator` / `developer-devops`) and Code Review](references/execution.md).
4. **03 Testing.** Execute human-like runtime tests via sub-agents (API/`curl`, browser UI, CLI/smoke) with explicit operator permissions per [Testing](references/testing.md). Report limitations honestly and route bugs back to TDD/DevOps with operator confirmation.
5. **04 Reconciliation.** Apply [delivery reconciliation](references/execution.md#reconciliation) using observed results. Preserve outstanding decisions and cite affected PBIs or tasks.

Use the [participant messages](templates/participant-messages.md) for every transition and material decision. Report observed progress. Wait for the operator before expanding the authorized scope, destinations or execution policy.

Apply [phase records](references/phase-records.md) before advancing, pausing or ending each phase and after each returned execution slice. Never use a cached path as authority. Use `local-memory` for separately authorized cache updates. For verified active linked changes, apply [linked memory sync](references/phase-records.md#linked-memory-sync) automatically through `business-memory` (attachments, `phase-summary`, `delivery checkpoint` and approved `PASS` test promotion to `03-product/testing/<scope>.md`); route separately authorized structural consolidation (`04-architecture/`, `01`–`05`, `archive`) through `business-memory` as well, and keep Git writes out of scope.

On any recurring environment, configuration, setup, integration or shared tooling failure during phases `00`–`04` (e.g., local Python `.venv`, env vars, toolchain setup), invoke [troubleshooting](../troubleshooting/SKILL.md) in **interactive mode** as a cross-cutting aid (lookup first; record reusable diagnostics only when they pass its admission gates and with write authority). Keep this non-blocking: never alter phase status, approval gates or delivery state based on troubleshooting persistence.
