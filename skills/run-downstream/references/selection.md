# Delivery route decision

## 01.3 Compare eligible routes

Assess one independently deliverable slice at a time. Keep coupled changes together. Start with upstream effort, confidence and risks when available. Update the assessment with checkout evidence, requirement clarity, design gaps, dependency impact, test coverage, regression risk, rollback difficulty and review obligations. Explain material differences from Assessment. Project count, a new directory or an upstream effort rating alone never determines a route.

First exclude routes that cannot meet mandatory requirements. Hold the affected scope for unresolved business, security or structural decisions. A mandatory independent review excludes any path without that review. Verify the [executor inputs](execution.md) for the requested mode. Direct requires settled tactical design and, for headless TDD, existing matching specifications and tasks. Refinement can supply missing specs and tasks. Never silently change the requested mode.

Apply the first matching recommendation among eligible routes:

1. **Complete** for coordinated releases, significant integration or regression risk, difficult rollback or mandatory independent review. Include evidence of the risk, such as an API change requiring integrated acceptance.
2. **Refined** for bounded work needing tactical decisions, ordered tasks or missing required test scenarios.
3. **Direct** for clear, bounded behavior with a known verification method and no required refinement. A small function or an isolated bug can qualify even in a large system.

If the preferred route cannot run, offer a lower-cost route only if it covers all required controls. If a lighter route lacks prerequisites, consider the next eligible fuller route. If evidence cannot distinguish viable paths, request the smallest missing fact. If none qualify, report each blocker and the recovery action. Never recommend an unavailable route.

Use the [comparison template](../templates/execution-selection.md). Assign one status per route:

| Status | Meaning |
|---|---|
| Recommended | Best eligible fit for quality, risk and effort. Select at most one. |
| Available | Eligible with a reasonable tradeoff. |
| Not recommended | Eligible with disproportionate overhead or avoidable residual risk. Explain why. |
| Unavailable | A required input, capability or control is missing. Identify the prerequisite. |

For a localized, well-tested fix, explain why a full backlog, planning and dual review may add time and tokens with little additional assurance. For a coordinated change, explain the specific cross-project risk a lighter path leaves. Compare relative time and token use without inventing estimates.

## 01.4 Obtain and preserve the choice

Present all three routes before a new execution decision. A recommendation, general request to develop, prior cache or upstream authorization cannot substitute for the operator's selection. Apply the first matching row. In unattended execution return `BLOCKED` for any required user input.

| Situation | Action |
|---|---|
| Analysis only | Leave selection open unless explicitly supplied. Follow the [analysis handback](phase-records.md#analysis-handback) to prepare any authorized refinement and close without implementation. |
| Operator names a route | Honor any eligible choice, including a non-recommended option. Explain its risk without asking again. If unavailable, explain the blocker and wait for a viable choice or repair. |
| Resume of the same verified work without a requested change | Reuse the eligible recorded choice and summarize it. Reassess changed facts before reuse. |
| Operator delegates selection or requests autonomous downstream delivery within a defined scope | Use the eligible recommendation within that grant. Report the basis. Keep executor-specific gates. |
| Interactive default | Ask for one route by number or name and STOP. Resolve ambiguous replies before dispatch. |
| Unattended without sufficient authority | Return `BLOCKED` with the comparison and missing decision. |

Before delegation, record the selection in the existing authorized task or run record, or the session when no writable record exists. Use the decision line in the template and link it from the [phase record](phase-records.md). If session-only, include it in the handback for later resume. Keep route choices out of `.local-memory.toml`, architecture ADRs and upstream state. On a fresh session with no verifiable choice, recover the missing decision from the operator.

If scope, evidence, risk, controls or feasibility materially change, hold affected work at the next point of control. Preserve completed work, recheck intake and affected decisions, explain the change and refresh the comparison. Obtain authority before switching routes unless the operator explicitly delegated that change. For incomplete upstream, apply the [operator decision](bootstrap.md#incomplete-upstream-decision).
