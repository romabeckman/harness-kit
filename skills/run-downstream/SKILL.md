---
name: run-downstream
description: Prepare development from a Business Memory handoff or independent scope, guide architecture decisions, compare delivery routes for operator selection and reconcile results. Use for technical analysis and execution. Route product discovery and UX validation to run-upstream.
---

Apply [workflow responsibilities](../shared/workflow-boundaries.md) on entry, resume and intent changes. Run interactively. Identify analysis, start or resume. For analysis only, keep work read-only unless the operator authorizes saving analysis or producing refinement artifacts. End with the analysis handback. Analysis authority never authorizes implementation.

Load references at the step that uses them. Reuse unchanged guidance within the session. Preserve all required checks on entry, resume and scope changes.

1. **00 Preparation.** Apply [bootstrap and intake](references/bootstrap.md) in order. Verify workspace, origin (`change:<id>` or independent scope) and missing-change/bare-invocation handling before technical work.
2. **01 Analysis & Refinement.** Run mandatory, proportional [Technical Discovery and project architecture](references/architecture.md), then [confirm the path (`Refined` or optional `Direct` fast-path) and any `infra/platform` slices](references/selection.md) per work slice. Apply the [technical handback and interactive `scope-refinement` gate](references/phase-records.md#analysis-handback). STOP at each pending operator decision.
3. **02 Execution (Development & Review).** Require a verified choice and development authority. Apply the [execution and Review & QA contract](references/execution.md).
4. **03 Reconciliation.** Apply [delivery reconciliation](references/execution.md#reconciliation) using observed results. Preserve outstanding decisions and cite affected PBIs or tasks.

Use the [participant messages](templates/participant-messages.md) for every transition and material decision. Report observed progress. Wait for the operator before expanding the authorized scope, destinations or execution policy.

Apply [phase records](references/phase-records.md) before advancing, pausing or ending each phase and after each returned execution slice. Never use a cached path as authority. Use `local-memory` for separately authorized cache updates. Route authorized strategic architecture consolidation, change summaries and delivery sync through `business-memory`.
