# Refinement and delivery path decision

## 01.4 Compare eligible paths

Base the comparison on the completed [Technical Discovery](architecture.md#013-technical-discovery-mandatory-proportional) result, not guesswork. Assess one independently deliverable slice at a time (`app` vs. `infra/platform`). Keep coupled changes together. Start with upstream effort, confidence and risks when available. Update the assessment with checkout evidence, triggered macro domains, requirement clarity, design gaps, cross-project/BFF/integration impact, test coverage, regression risk, rollback difficulty and review obligations. Explain material differences from Assessment. Project count, a new directory or an upstream effort rating alone never determines the path.

First exclude paths that cannot meet mandatory requirements. Hold the affected scope for unresolved business, security or structural decisions. Verify the [execution inputs](execution.md).
- For **`infra/platform` slices** (IaC, GKE/Kubernetes, Gateway API, IAM, CI/CD, observability), assign `developer-devops` verification execution (skip `scope-refinement` DDD modeling when no domain logic lives in the slice).
- For **`app` slices**, `Direct` is eligible ONLY when Technical Discovery's Quick Check cleared macro triggers (or resolved them completely), tactical design is settled and verification is clear with no open integration or modeling gaps. Refinement (`Refined`) supplies tactical design (`003`), test scenarios (`004`) and applicable frontend UX traceability interactively, reusing `ARCHITECTURE.md` / Technical Discovery instead of redoing macro discovery.

Apply the first matching recommendation among eligible `app` paths:

1. **Refined (default)** for complex, multi-project (`frontend`, `bff`, `backend`), contract-changing, high-regression-risk, frontend-with-prototype or tactically ambiguous work needing interactive `scope-refinement` (`003` tactical design, `004` test scenarios and `frontend-ux-traceability.md`), ordered tasks or missing test scenarios.
2. **Direct (fast-path)** for simple, localized, well-understood behavior with no unresolved macro triggers, settled tactical design and a known verification method where skipping `scope-refinement` saves tokens without adding risk (e.g., an isolated bug or small function).

If `Direct` lacks prerequisites, recommend `Refined`. If evidence cannot distinguish viable paths, request the smallest missing fact. If neither qualifies, report each blocker and the recovery action. Never recommend an unavailable path.

Use the [comparison template](../templates/execution-selection.md). Assign one status per path:

| Status | Meaning |
|---|---|
| Recommended | Best eligible fit for quality, risk and token cost. Select at most one. |
| Available | Eligible with a reasonable tradeoff. |
| Not recommended | Eligible with disproportionate overhead or avoidable residual risk. Explain why. |
| Unavailable | A required input, capability or control is missing. Identify the prerequisite. |

For a localized, well-tested fix, explain why `scope-refinement` adds time and tokens with little additional assurance. For multi-project or contract-changing work, explain the specific integration or regression risk `Direct` leaves. Compare relative time and token use without inventing estimates.

## 01.5 Obtain and preserve the choice

Present both paths (`Refined` and `Direct`) before a new execution decision. A recommendation, general request to develop, prior cache or upstream authorization cannot substitute for the operator's selection. Apply the first matching row.

| Situation | Action |
|---|---|
| Analysis only | Leave selection open unless explicitly supplied. Follow the [analysis handback](phase-records.md#analysis-handback) to close `01 Analysis` once the Technical Discovery Exit Gate passes, without entering `02 Execution`. |
| Operator names a path | Honor any eligible choice, including a non-recommended option. Explain its risk without asking again. If unavailable, explain the blocker and wait for a viable choice or repair. |
| Resume of the same verified work without a requested change | Reuse the eligible recorded choice and summarize it. Reassess changed facts before reuse. |
| Interactive default | Ask for one path by number or name and STOP. Resolve ambiguous replies before dispatch. |

Before dispatch, record the selection in the existing authorized task or run record, or the session when no writable record exists. Use the decision line in the template and link it from the [phase record](phase-records.md). If session-only, include it in the handback for later resume. Keep path choices out of `.local-memory.toml`, architecture ADRs and upstream state. On a fresh session with no verifiable choice, recover the missing decision from the operator.

If scope, evidence, risk, controls or feasibility materially change, hold affected work at the next point of control. Preserve completed work, recheck intake and affected decisions, explain the change and refresh the comparison. Obtain authority before switching paths. For incomplete upstream, apply the [operator decision](bootstrap.md#incomplete-upstream-decision).
