# Integrated sessions only

Ask [business-memory](../../business-memory/SKILL.md) for the authorized scope, guardrails, baseline and change. Apply its reading policy. Treat project learning proposals as unapproved inputs. Use [initiative memory](../../business-memory/references/INITIATIVE-MEMORY.md) for phase data.

| Event | Required action |
| --- | --- |
| Start or resume | Retrieve current semantic records, pending questions, evidence and historical decisions for the selected change. If a legacy initiative lacks essential records, report a migration gap. NEVER infer missing decisions from a published package or search project PBB directories. |
| Phase 01–08 or participant decision | Take a semantic snapshot before edits. Submit the [phase result](phase-contract.md) and [milestone delta](milestone-contract.md) as one guarded initiative publication. Include exact answers and provenance. Keep prior checkpoint pointers in drafts. Failed and blocked results preserve partial evidence without replacing verified records. |
| Phase 07 | Stage a new variant outside the repository or revise an isolated copy of its verified persistent files. Request prototype publication through the [attachment protocol](../../business-memory/references/CONSOLIDATION-RULES.md#import-a-working-package). Use permanent locators in the semantic result. Do not mark M07 reviewed until explicit review evidence matches the current specification. On correction reopen affected phases and invalidate stale handoffs. |
| Review or handoff | Verify scope, semantic coverage, authority, asset availability and baseline. Require a fresh compatibility publication only for a destination requiring a package or an existing publication affected by changes. |
| Read-only or failure | Report non-persistence or last verified revision and unresolved gaps. Preserve pending files. Reconcile before retrying. |

Keep each guarded attachment operation separate from semantic confirmation. If attachment staging requires a checkpoint, keep review and handoff pending until the semantic record references verified files. Never reuse a stale fingerprint or mark a partial publication ready. Preserve the initiative pointer across checkpoint-only changes.

## Compatibility publication

1. Reconcile selected and deferred items against verified semantic records. Preserve qualified IDs and historical mapping. If any required content is missing, block that destination and return the affected IDs.
2. Request preparation through the [attachment protocol](../../business-memory/references/CONSOLIDATION-RULES.md#import-a-working-package). Invoke [pbb-design](../../pbb-design/SKILL.md) with `slice=materialize`, the verified retrieval, stable package ID, approved assets, prior mappings and fresh temporary destination. On `BLOCKED` or `FAILED`, return gaps to the owning phase. On `COMPLETED`, submit the exact working package to business-memory for guarded publication. Never generate a project copy or republish on resume alone.
3. Verify the resulting persistent entry, assets and consumer eligibility against the same revision. Recheck stale decisions, permissions, selected items and availability under the [handoff contract](handoff-contract.md). Preserve previous valid publication on failure. Do not automatically switch to a partial start.
4. Clean up only authorized disposable files after verifying ownership, real paths, unchanged inventory, no redirections, independent recovery and no consumer dependencies. Preserve originals, user files, permanent prototypes and SDK destinations. If uncertain keep the files and report the remaining action.
