# Refinement and delivery path decision (`02 Design`)

## 02.4a Compare eligible paths

Run inside [02 Design](design.md) **after** `01 Analysis` Technical Discovery AND `02.1`–`02.3` internal code architecture (`docs/adr/ARCHITECTURE.md` and `docs/adr/TESTS.md` settled as `planned` or `Inherited`). Assess one independently deliverable slice at a time (`app` vs. `infra/platform`). Keep coupled changes together. Start with upstream effort, confidence and risks when available. Update the assessment with checkout evidence, triggered macro domains, requirement clarity, remaining tactical/modeling gaps, cross-project/BFF/integration impact, test strategy, regression risk, rollback difficulty and review obligations. Explain material differences from Assessment. Project count, a greenfield/new repository or an upstream effort rating alone NEVER determines or disqualifies a path.

First exclude paths that cannot meet mandatory requirements. Hold the affected scope for unresolved business, security or structural conflicts. Verify the [execution inputs](execution.md).
- For **`infra/platform` slices** (IaC, GKE/Kubernetes, Gateway API, IAM, CI/CD, observability), assign `developer-devops` verification execution (skip `Refined`/`Direct` comparison and `scope-refinement`).
- For **`app` slices**, both paths already have internal code architecture, folder structure, test strategy, and any applicable [Dimension 4](design.md#dimension-4--data-schema--api-contract-conditional) data schema / API contract settled by `02.1`–`02.3`. Evaluate eligibility strictly on whether formal pre-dev specification (`02.5` `scope-refinement` `003`/`004` + UX) is required:
  - **`Direct` is eligible** whenever macro triggers were cleared, resolved, **or explicitly deferred as a settled scope boundary** (e.g., `App & Integrations` focus deferring deploy/scale/platform/future-wave integrations), behavioral rules and acceptance criteria are clear, and `02.1`–`02.3` settled internal code architecture, verification (`docs/adr/ARCHITECTURE.md` + `TESTS.md`), and any applicable `DATABASE.md` / `API-DESIGN.md` baseline. **NEVER** mark `Direct` `Unavailable` solely because a repository is greenfield/new or because explicitly deferred wave/infra items remain out of current scope.
  - **`Direct` is `Unavailable` ONLY** when genuine unresolved blocking ambiguities remain in current-scope business invariants, cross-service/API contracts, security/data boundaries, concurrency, or unmapped UI/UX flows that require formal `003`/`004`/UX modeling before TDD.
  - **`Refined`** runs interactive `scope-refinement` (`003` tactical design, `004` test scenarios and applicable `frontend-ux-traceability.md`) in `02.5`, reusing Technical Discovery and `02.2`/`02.3` `docs/adr/ARCHITECTURE.md` instead of redoing macro or code-architecture discovery.

Apply the first matching recommendation among eligible `app` paths:

1. **Refined (default)** for complex, multi-project (`frontend`, `bff`, `backend`), contract-changing, high-regression-risk, frontend-with-prototype or domain-ambiguous work needing interactive `scope-refinement` (`003` tactical design, `004` test scenarios and `frontend-ux-traceability.md`), ordered tasks or formal edge-case scenario modeling.
2. **Direct (fast-path)** for simple, localized or well-understood scope (including a simple greenfield CRUD with settled PBB rules and `02.2`/`02.3` code architecture + test baseline) where skipping `003`/`004` saves time and tokens without adding risk.

If `Direct` is genuinely `Unavailable`, state the exact current-scope blocker and recommend `Refined`. If evidence cannot distinguish viable paths, request the smallest missing fact. If neither qualifies, report each blocker and the recovery action. Never recommend an unavailable path.

Use the [comparison template](../templates/execution-selection.md). **PROHIBITED:** mention internal skill or prompt rules (e.g., *"the run-downstream skill requires..."*) in participant messages; explain trade-offs in plain engineering terms. Assign one status per path:

| Status | Meaning |
|---|---|
| Recommended | Best eligible fit for quality, risk and token cost. Select at most one. |
| Available | Eligible with a reasonable tradeoff. |
| Not recommended | Eligible with disproportionate overhead or avoidable residual risk. Explain why. |
| Unavailable | A required current-scope input, contract or invariant is missing (never triggered by greenfield status alone or explicitly deferred scope). Identify the exact prerequisite. |

For simple, well-specified work, explain why `003`/`004` adds time and tokens with little additional assurance. For complex, multi-project or contract-changing work, explain the specific modeling, integration or regression risk `Direct` leaves. Compare relative time and token use without inventing estimates.

## 02.4b Obtain and preserve the choice

Present both paths (`Refined` and `Direct`) in the comparison table before running `02.5` or advancing to `03 Execution`. A recommendation, general request to develop, prior cache or upstream authorization cannot substitute for the operator's selection. Apply the first matching row.

| Situation | Action |
|---|---|
| Design only (no implementation authority) | Obtain path choice if needed to decide whether to run `02.5` (`003`/`004`/UX) in `02 Design`; close `02 Design` without entering `03 Execution`. |
| Operator names a path | Honor any eligible choice, including a non-recommended option. Explain its risk without asking again. If genuinely unavailable, explain the current-scope blocker and wait for a viable choice or repair. |
| Resume of the same verified work without a requested change | Reuse the eligible recorded choice and summarize it. Reassess changed facts before reuse. |
| Interactive default | Ask for one path by number or name and STOP. Resolve ambiguous replies before advancing. |

Before `02.5` or `03 Execution` dispatch, record the selection in the existing authorized task or run record, or the session when no writable record exists. Use the decision line in the template and link it from the [phase record](phase-records.md). If session-only, include it in the handback for later resume. Keep path choices out of `.local-memory.toml`, architecture ADRs and upstream state. On a fresh session with no verifiable choice, recover the missing decision from the operator.

If scope, evidence, risk, controls or feasibility materially change, hold affected work at the next point of control. Preserve completed work, recheck intake and affected decisions, explain the change and refresh the comparison. Obtain authority before switching paths. For incomplete upstream, apply the [operator decision](bootstrap.md#incomplete-upstream-decision).
