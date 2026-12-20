# Phase 00 — Preparation

## Session entry

Resolve these inputs in order before announcing a phase. In Interactive mode use the [initial questions](../../templates/participant-messages.md#initial-questions), one per turn. In Autonomous mode resolve from available context and report missing required inputs.

| Input | Skip the question when | Ask when |
| --- | --- | --- |
| Memory destination | A destination was supplied or a single existing domain memory is known. | No destination is resolved. If several roots match, present the candidates. Offer the active workspace when empty apart from optional `.git` metadata. |
| Functional role | A role, a skip or an opt-out is already resolved by the [actor protocol](../../../business-memory/references/INDEX-RULES.md#local-actor-role). | The role is unresolved and the actor protocol allows prompting. Use the role choices in the participant template. |

Never infer a domain root from an application service directory. Pass role and privacy choices to `business-memory`. Apply the same actor protocol if the participant asks to stop using a profile later.

## Readiness and preparation

Evaluate the procedure below on every integrated start or resume. Enter Phase 00 when memory needs initialization or recovery, or when a required input, permission, reconciliation or artifact needs participant action. Otherwise complete the checks without a Phase 00 turn and continue directly to the requested phase or verified next action. A missing optional profile or mapping never requires Phase 00.

1. **Validate memory and authority.** Compare the root with the [root orientation contract](../../../business-memory/references/DOCUMENT-CONTRACT.md#area-specific-ownership-rules). Route a new destination that can be created or a root missing orientation to setup. Route an inaccessible or corrupt root to [recovery](../concurrency.md). Confirm missing authorization only for the writes required by the requested work. Resolve VCS commit/push authorization separately when sync is requested. If writes are unauthorized, explicitly offer read-only facilitation when useful.
2. **Initialize when needed.** Request authorized [business-memory](../../../business-memory/SKILL.md) `setup` with the root and known domain context. In Interactive mode ask for the smallest missing domain input if setup needs it. In Autonomous mode report missing required inputs. Await successful setup `--check` before retrieval or initiative creation. Apply any authorized local actor preference through `business-memory` once the root is initialized.
3. **Resolve initiative and scope.** Request retrieval by qualified change ID, scope or bounded catalog. If intent is unresolved, ask whether to start a new change or resume one. For ambiguous matches, show candidate IDs, titles, phases and milestones. Before creation, obtain the missing domain anchor, scope boundary, or initiative objective only when required. Request creation or authorized reopening through `business-memory`.
4. **Resolve the next action.** Infer [execution mode](../execution-modes.md) and expected deliverable from the request and checkpoint. Ask about a gap only if it changes the next phase or deliverable. On resume apply [conflict routing](../concurrency.md), retrieve the [semantic revision](../memory-integration.md), and verify any artifact or project mapping required for the next action. Never substitute a working canvas, published PBB or project directory for missing knowledge.
5. **Continue with verified context.** Apply the [M00 contract](../milestone-contract.md) when state changes. If Phase 00 was entered, report its result and use the phase transition format. Otherwise start with the target phase or its resume message.

Use the business root for persistent deliverables. Reserve temporary space outside memory only for generated artifacts or authorized publication.
