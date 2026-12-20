---
name: run-downstream
description: Prepare authorized development from a Business Memory handoff or independent scope, choose a delivery route, and reconcile implementation evidence. Use for technical execution and delivery analysis. Route product discovery and UX validation design to run-upstream.
---

1. Apply [workflow responsibilities](../shared/workflow-boundaries.md). Honor analysis-only requests. Identify whether the operator wants to start or resume.
2. Apply [upstream handoff intake and bootstrap](references/bootstrap.md). Confirm scope, destinations and architecture before delegating.
3. Recommend and apply one [execution route](references/execution.md). Explain the evidence and tradeoffs. Obtain a choice when the operator has not already authorized an eligible route.
4. Apply [delivery reconciliation](references/execution.md#reconciliation) using observed results. Preserve outstanding decisions and cite affected PBIs or tasks.

Use the [participant messages](templates/participant-messages.md) for every transition and material decision. Report observed progress. Wait for the operator before expanding the authorized scope, destinations or execution policy.

Never use a cached path as authority. Keep Business Memory read-only during technical execution. Use `local-memory` for separately authorized cache updates and `business-memory` for separately authorized delivery sync.
