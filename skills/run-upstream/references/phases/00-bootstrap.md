# Phase 00 — Preparation

## Session entry

When starting from an authorized code checkout, use [local-memory](../../../local-memory/SKILL.md) to resolve its Business Memory pointer. Verify the destination before retrieval. Ask for the root only if it remains unresolved. Use the same skill for separately authorized link setup.

After resolving the destination, have business-memory [verify any existing cache](../../../business-memory/references/INDEX-RULES.md#local-user-cache) before resolving the role. On invalid cache use `unknown` without prompting for a replacement profile. Continue independent work with verified context and retry cache setup only after correction.

Resolve the destination, then the functional role. In Interactive mode use the [initial questions](../../templates/participant-messages.md#initial-questions), one per turn. In Autonomous mode use available context and report missing required inputs.

| Input | Skip the question when | Ask when |
| --- | --- | --- |
| Memory destination | Use the supplied destination, a verified root from the current context, or the active workspace if it has domain orientation. Check the [root orientation contract](../../../business-memory/references/DOCUMENT-CONTRACT.md#area-specific-ownership-rules) at those exact paths. | No destination is resolved. If several roots match, present the candidates. Offer the active workspace when empty apart from optional `.git` metadata. |
| Functional role | A role, a skip or an opt-out is already resolved by the [actor protocol](../../../business-memory/references/INDEX-RULES.md#local-actor-role). | The role is unresolved and the actor protocol allows prompting. Use the role choices in the participant template. |

Treat a role selected in response to the disclosed local-save question as a confirmed preference unless marked session-only. Forward the participant role separately from the automated writer, including in delegated interviews.

On confirmation with write authority, apply the [actor protocol](../../../business-memory/references/INDEX-RULES.md#local-actor-role) in the same turn, BEFORE the next question or initiative routing. If the cache is missing, run preparation below immediately. For both new and existing valid caches, write the preference and re-read `<business-root>/.local-memory.toml` to verify the expected `[actor]` values. Cache creation alone does not confirm persistence. Report saved only after verification. On failure, report the concrete blocker and retain the choice for this session.

Never infer a domain root from an application service directory. Pass role and privacy choices to `business-memory`. Apply the same actor protocol if the participant asks to stop using a profile later.

## Readiness and preparation

Check readiness on every integrated start or resume. Enter `00 - Preparation` when the root or local cache still needs setup for writable work, root recovery is required, or session entry needs a required input or permission. If the structure and cache exist and readiness checks pass, skip provisioning and route the initiative below. An empty profile or missing optional mapping does not trigger preparation. Read-only sessions never create either artifact.

1. **Prepare.** Before provisioning, resolve only session entry and required write permissions. NEVER ask product questions (platform, distribution, compatibility) to initialize memory. Defer missing initiative inputs to routing below and discovery questions to Phase 01. Reuse known domain context. Use the preparation label for setup questions. Route an inaccessible or corrupt root to [recovery](../concurrency.md). Resolve VCS commit/push authority separately if sync was requested. When writes are unauthorized, offer read-only facilitation if the available context supports it.
2. **Provision to finish preparation.** Ask [business-memory](../../../business-memory/SKILL.md) to complete `setup` for missing orientation or a missing cache. Pass the resolved root, known domain context, and permitted local preferences. Require a successful `--check` and a verified cache result before reporting successful setup. If only the cache is missing, reuse the verified structure. If cache initialization fails, retain the verified structure, report the cache gap, and retry only that step.

## Route the initiative after preparation

1. Derive scope, domain and objective from the initial request and confirmed answers. Look up the change by qualified ID, scope or bounded catalog. Ask only for missing business context or unresolved intent. For ambiguous matches, show candidate IDs, titles, phases and milestones. Use the preparation label until the target phase is known. If `--retrieve` returns non-zero `pending_counts.hygiene` or `pending_counts.domain_gaps`, mention it in one informational line pointing to `business-memory sanitize` without interrupting the phase flow. If later discovery/design pivots away from the initial anchor or introduces a distinct subdomain, reassess `scopes` and canonical `capability:*` targets before upstream consolidation rather than piling unrelated behavior into one legacy scope or capability.
2. Resolve [execution mode](../execution-modes.md) and deliverable. On resume reconcile, retrieve the [semantic revision](../memory-integration.md), and verify any artifact or project mapping required for the next action. Never substitute a working canvas, published PBB or project directory for missing knowledge.
3. For writable sessions, complete the applicable route before advancing, even when provisioning was skipped. On failure STOP advancement, apply [recovery](../concurrency.md) and report the concrete blocker if unresolved.
   - **New:** Pass the original scope, objective and [interview](../memory-integration.md#interview-continuity) to business-memory. Complete [domain resolution and creation](../../../business-memory/references/UPSTREAM-CHECKPOINT.md#change-record) in the same turn. Verify the saved change and [M00](../milestone-contract.md). Show the path and `## INTERVIEW` at first save.
   - **Existing:** Resume the verified checkpoint and interview. Request authorized reopening through business-memory when required. NEVER reset progress to M00.
4. Before yielding at the end of Phase 00 use the [transition template](../../templates/participant-messages.md#phase-completion-and-transition) and report which preparation artifacts were created or reused. If the next phase is already authorized, start it in the same turn. When preparation was skipped, start with the target phase or its resume message.

Apply [managed operations](../../../business-memory/references/INITIATIVE-MEMORY.md#managed-operations) from the first draft. Inspect interrupted operations on resume even when setup is skipped.
