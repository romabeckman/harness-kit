# Phase 00 — Preparation

## Session entry

When starting from an authorized code checkout, use [local-memory](../../../local-memory/SKILL.md) to resolve its Business Memory pointer. Verify the destination before retrieval. Ask for the root only if it remains unresolved. Use the same skill for separately authorized link setup.

After resolving the destination, have business-memory [verify any existing cache](../../../business-memory/references/INDEX-RULES.md#local-user-cache) before resolving the role. On invalid cache use `unknown` without prompting for a replacement profile. Continue independent work with verified context and retry cache setup only after correction.

Resolve the destination, then the functional role. In Interactive mode use the [initial questions](../../templates/participant-messages.md#initial-questions), one per turn. In Autonomous mode use available context and report missing required inputs.

| Input | Skip the question when | Ask when |
| --- | --- | --- |
| Memory destination | Use the supplied destination, a verified root from the current context, or the active workspace if it has domain orientation. Check the [root orientation contract](../../../business-memory/references/DOCUMENT-CONTRACT.md#area-specific-ownership-rules) at those exact paths. | No destination is resolved. If several roots match, present the candidates. Offer the active workspace when empty apart from optional `.git` metadata. |
| Functional role | A role, a skip or an opt-out is already resolved by the [actor protocol](../../../business-memory/references/INDEX-RULES.md#local-actor-role). | The role is unresolved and the actor protocol allows prompting. Use the role choices in the participant template. |

Before ending preparation resolve the participant role separately from the automated writer. Forward a supplied session role even in delegated interviews. Persist only an explicitly remembered preference. Verify it after setup and report session-only, saved or anonymous status. Never replace a participant role with the writer identity.

Never infer a domain root from an application service directory. Pass role and privacy choices to `business-memory`. Apply the same actor protocol if the participant asks to stop using a profile later.

## Readiness and preparation

Check readiness on every integrated start or resume. Enter `00 - Preparation` when the root or local cache still needs setup for writable work, root recovery is required, or session entry needs a required input or permission. If the structure and cache exist and readiness checks pass, continue directly to the requested phase or verified next action. An empty profile or missing optional mapping does not trigger preparation. Read-only sessions never create either artifact.

1. **Prepare.** Before provisioning, resolve only session entry and required write permissions. NEVER ask product questions (platform, distribution, compatibility) to initialize memory. Defer missing initiative inputs to routing below and discovery questions to Phase 01. Reuse known domain context. Use the preparation label for setup questions. Route an inaccessible or corrupt root to [recovery](../concurrency.md). Resolve VCS commit/push authority separately if sync was requested. When writes are unauthorized, offer read-only facilitation if the available context supports it.
2. **Provision to finish preparation.** Ask [business-memory](../../../business-memory/SKILL.md) to complete `setup` for missing orientation or a missing cache. Pass the resolved root, known domain context, and permitted local preferences. Require a successful `--check` and a verified cache result before reporting successful setup. If only the cache is missing, reuse the verified structure. If cache initialization fails, retain the verified structure, report the cache gap, and retry only that step. Apply pending local preferences to an existing cache through the [actor protocol](../../../business-memory/references/INDEX-RULES.md#local-actor-role) under the same authority.

## Route the initiative after preparation

Apply [interview continuity](../memory-integration.md#interview-continuity) to the initial change draft before the [business-memory creation preflight](../../../business-memory/references/STATE-RULES.md#change-record) at M00. Resume existing changes from their verified checkpoint and interview. At the first saved interview, show the participant the change path and `## INTERVIEW` section.

1. Request the scoped change by qualified ID, scope or bounded catalog. If intent is unresolved, ask whether to start or resume. For ambiguous matches, show candidate IDs, titles, phases and milestones. Ask only for missing scope, domain anchor or objective that is required for creation. Use the preparation label for routing decisions before a target phase is known. Request creation or authorized reopening through `business-memory`.
2. Resolve [execution mode](../execution-modes.md) and deliverable. On resume reconcile, retrieve the [semantic revision](../memory-integration.md), and verify any artifact or project mapping required for the next action. Never substitute a working canvas, published PBB or project directory for missing knowledge.
3. Apply [M00](../milestone-contract.md) when the verified initiative context changes. Before yielding at the end of Phase 00 use the [transition template](../../templates/participant-messages.md#phase-completion-and-transition) and report which preparation artifacts were created or reused. If the next phase is already authorized, start it in the same turn. When preparation was skipped, start with the target phase or its resume message.

Apply [managed operations](../../../business-memory/references/INITIATIVE-MEMORY.md#managed-operations) from the first draft. Inspect interrupted operations on resume even when setup is skipped.
