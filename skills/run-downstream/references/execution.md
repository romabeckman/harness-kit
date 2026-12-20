# Execution routes

Select by work slice. Respect the workspace validation and authorized acceptance criteria from [bootstrap](bootstrap.md). Pass each executor the scope, project roots, accepted architecture, evidence locators and verification criteria. Preserve selected PBI IDs and original source revisions. For a route change outside the authorization, keep valid work and ask before taking the new action.

| Condition | Route and contract |
|---|---|
| Coordinated deliveries, difficult rollback, substantial integration risk or required independent review | Complete. Delegate to [autonomous-orchestrator](../../autonomous-orchestrator/SKILL.md) with the accepted scope and projects. Use its current entry and state. Explain the `resume` or `reset` effects. A new run may use reset only with explicit authorization after checking `docs/product/`. The engine performs internal refinement, review and retries. |
| Bounded delivery with unresolved technical design or missing mandatory scenarios for headless TDD | Refined. Collect decisions before calling [scope-refinement](../../scope-refinement/SKILL.md) in its autonomous contract. Provide scope, projects, domain and rules. Verify generated design and scenarios against accepted decisions. Delegate to TDD once validated. |
| Localized delivery with clear expected behavior and a verification method | Direct. Invoke [interactive TDD](../../tdd-orchestrator/references/INTERACTIVE.md) with the reviewed requirement, or autonomous TDD only with valid task IDs and existing 003/004 specifications. Route to refinement if headless execution requires missing specifications. |

A frontend and backend requiring a coordinated API change and integrated acceptance are candidates for the complete route. Classify independent deliveries separately. Suspend only the affected part for unresolved business or security requirements. Follow [TDD completion](../../tdd-orchestrator/SKILL.md) for the light routes. For autonomous TDD outside the engine, arrange the authorized post-acceptance review and documentation through the downstream caller. Deployment requires its own authority. For the complete route communicate before delegation and when control returns.

## Reconciliation

1. Compare actual tests, reviews and implementation evidence against each acceptance criterion. For an integrated feature, require evidence across projects and the shared integration. Keep missing results pending. Preserve revision and project identity per result.
2. Verify technical memory from the executor or request an authorized `project-memory` update for independently verified work. Avoid duplicate updates.
3. For a Business Memory origin, produce a delivery checkpoint through the [sync contract](../../business-memory/references/STATE-RULES.md#sync-and-slice-continuity) only under separate sync authority. Include change, PBI, project, revision, validation and observed deployment status. For independent scope, report technical results.
4. Return **Scope**, **Execution and evidence**, **Memory and deployment**, and **Pending actions**. Report partial work and sync status explicitly.
