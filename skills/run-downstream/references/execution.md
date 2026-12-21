# Execution routes

## 02 Dispatch

Apply the [verified choice](selection.md#014-obtain-and-preserve-the-choice) to the authorized slice. Announce the route, work to run, outstanding executor gates and next reporting point. Respect the validated workspace and protected Business Memory boundary through nested calls.

Pass each executor the reviewed scope, project roots, domain, per-project stack and architecture, test approach, applicable constraints, open tactical gaps and acceptance criteria. For linked work include change and selected PBI IDs, reviewed revision, retrieval evidence, approved answers, rule IDs with exceptions, boundaries and applicable UX sources. Preserve exclusions and provenance. Reuse verified decisions as inputs to refinement. Do not relabel the original handoff target.

| Route | Required inputs and execution |
|---|---|
| Direct | Invoke [interactive TDD](../../tdd-orchestrator/references/INTERACTIVE.md) with the reviewed requirement and verification method. For [autonomous TDD](../../tdd-orchestrator/references/AUTONOMOUS.md), require feature ID, domain, project paths, selected task IDs and matching current 003/004 specifications before dispatch. |
| Refined | Require the verified [Analysis refinement handback](phase-records.md#analysis-handback). Reuse its same-scope design, task IDs and scenarios, then apply the same TDD input gates as Direct. If the handback is missing, stale or conflicted, return affected work to Analysis before dispatch. |
| Complete | Delegate once to [autonomous-orchestrator](../../autonomous-orchestrator/SKILL.md) with the accepted scope and projects. Include any verified Analysis handback and matching specifications as planning evidence. The engine owns internal refinement, state, review and retries. Preserve its initial gate. Explain that `resume` preserves product state and `reset` discards it. Require explicit reset authorization after inspecting `docs/product/`. Choosing Complete alone never authorizes reset. |

Follow [TDD completion](../../tdd-orchestrator/SKILL.md) for Direct and Refined. For autonomous TDD outside the engine, arrange authorized post-acceptance review and documentation through the downstream caller. Deployment requires its own authority. For Complete report results when control returns. On changed prerequisites or a requested route switch, return to [selection](selection.md).

## Reconciliation

1. Compare actual tests, reviews and implementation evidence against each acceptance criterion. For an integrated feature, require evidence across projects and the shared integration. Keep missing results pending. Preserve revision and project identity per result.
2. Verify technical memory from the executor or request an authorized `project-memory` update for independently verified work. Avoid duplicate updates.
3. For a verified Business Memory origin, apply [delivery feedback](#delivery-feedback) on every route, including early exits. For independent scope, report technical results.
4. Return **Scope**, **Execution and evidence**, **Memory and deployment**, and **Pending actions**. Include the selected route, evidence of any required reviews, partial work, sync status and any session-only decision line.

## Delivery feedback

For each COMPLETED, BLOCKED or FAILED feature, record the outcome in the validated technical state root's `docs/product/DECISIONS.md` even when sync is pending. Reuse matching executor entries. Include feature ID, change ID, applicable PBI IDs, project, revision or local locator, validation evidence or blocker, deployment status and available deployment locator. If local writing is unavailable or unauthorized, return the unsaved entry under **Pending actions**.

For the verified result, only under separate delivery sync authority, request the [delivery checkpoint](../../business-memory/references/STATE-RULES.md#sync-and-slice-continuity). Mark sync verified only with evidence. Otherwise retain pending status and the next action in the local entry and closeout.
