# Execution: development and review

## 02 Dispatch

Apply the [verified choice](selection.md#014-obtain-and-preserve-the-choice) to the authorized slice. Announce the path (`Refined` or `Direct`), work to run, Review & QA policy, outstanding gates and next reporting point. Respect the validated workspace and protected Business Memory boundary through nested calls.

Pass each executor the reviewed scope, project roots, domain, per-project stack and architecture, test approach, applicable constraints, open tactical gaps and acceptance criteria. For linked work include change and selected PBI IDs, reviewed revision, retrieval evidence, approved answers, rule IDs with exceptions, boundaries and applicable UX sources. Preserve exclusions and provenance. Reuse verified decisions as inputs. Do not relabel the original handoff target.

| Path | Required inputs and execution |
|---|---|
| Refined | Require the verified [Analysis refinement handback](phase-records.md#analysis-handback). Reuse its same-scope `001`–`004` specs, cross-project integration contracts, task IDs and scenarios, then invoke [interactive TDD](../../tdd-orchestrator/references/INTERACTIVE.md). If the handback is missing, stale or conflicted, return affected work to Analysis before dispatch. |
| Direct | Fast-path for simple, isolated scope with settled tactical design and clear verification. Invoke [interactive TDD](../../tdd-orchestrator/references/INTERACTIVE.md) with the reviewed requirement and verification method. |

Follow [TDD completion](../../tdd-orchestrator/SKILL.md) for both paths, then apply [Review & QA](#review-and-qa). Deployment requires its own authority. On changed prerequisites or a requested path switch, return to [selection](selection.md).

## Review and QA

| Scope risk | Policy | Checks |
|---|---|---|
| Complex, multi-project, contract/API/schema change, security-sensitive or high rollback risk | **Mandatory** before Reconciliation | Run [`the-grumpy-tech-lead`](../../the-grumpy-tech-lead/SKILL.md) (`harness-tech-lead`) and [`adversarial-qa`](../../adversarial-qa/SKILL.md) (`harness-qa`) against the changed code, specs and test evidence. |
| Simple, localized `Direct` change | **Optional** | Offer Review & QA to the operator; skip only with explicit acceptance or when risk criteria above do not apply. |

Any `HIGH`/`CRITICAL` security defect or crash blocks acceptance regardless of score. Return blocking defects to TDD for fix and re-verification. Preserve review verdicts and evidence in the phase record.

## Reconciliation

1. Compare actual tests, reviews and implementation evidence against each acceptance criterion. For an integrated feature, require evidence across projects and the shared integration. Keep missing results pending. Preserve revision and project identity per result.
2. Verify technical memory from the executor or request an authorized `project-memory` update for independently verified work. Avoid duplicate updates.
3. For a verified Business Memory origin, apply [delivery feedback](#delivery-feedback) on both paths, including early exits. For independent scope, report technical results.
4. Return **Scope**, **Execution and evidence**, **Memory and deployment**, and **Pending actions**. Include the selected path, evidence of any required or waived reviews, partial work, sync status and any session-only decision line.

## Delivery feedback

For each COMPLETED, BLOCKED or FAILED feature, record the outcome in the validated technical state root's `docs/product/DECISIONS.md` even when sync is pending. Reuse matching executor entries. Include feature ID, change ID, applicable PBI IDs, project, revision or local locator, validation evidence or blocker, deployment status and available deployment locator. If local writing is unavailable or unauthorized, return the unsaved entry under **Pending actions**.

For the verified result, only under separate delivery sync authority, request the [delivery checkpoint](../../business-memory/references/STATE-RULES.md#sync-and-slice-continuity). Mark sync verified only with evidence. Otherwise retain pending status and the next action in the local entry and closeout.
