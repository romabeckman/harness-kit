# Integrated sessions only

Ask [business-memory](../../business-memory/SKILL.md) for the authorized scope, guardrails, baseline and change. Apply its reading policy. Treat project learning proposals as unapproved inputs. Use [initiative memory](../../business-memory/references/INITIATIVE-MEMORY.md) for phase data.

| Event | Required action |
| --- | --- |
| Start or resume | Retrieve current semantic records, pending questions, evidence and historical decisions for the selected change. If a legacy initiative lacks essential records, report a migration gap. NEVER infer missing decisions from a published package or search project PBB directories. |
| Phase 01–08 or participant decision | Take a semantic snapshot before edits. Submit the [phase result](phase-contract.md) and [milestone delta](milestone-contract.md) as one guarded initiative publication. Include exact answers and provenance. Keep prior checkpoint pointers in drafts. Failed and blocked results preserve partial evidence without replacing verified records. |
| Phase 07 | Stage a new variant outside the repository or revise an isolated copy of its verified persistent files. For an active PBB, stage the variant inside the exported package and retain its ID and companions. Request prototype publication through the [attachment protocol](../../business-memory/references/CONSOLIDATION-RULES.md#import-a-working-package). Use permanent locators in the semantic result. Do not mark M07 reviewed until explicit review evidence matches the current specification. On correction reopen affected phases and invalidate stale handoffs. |
| Review or handoff | Verify scope, semantic coverage, authority, asset availability and baseline. Check the last verified canvas against affected records and the requested destination. |
| Read-only or failure | Report non-persistence or last verified revision and unresolved gaps. Preserve pending files. Reconcile before retrying. |

Keep each guarded attachment operation separate from semantic confirmation. If attachment staging requires a checkpoint, keep review and handoff pending until the semantic record references verified files. Never reuse a stale fingerprint or mark a partial publication ready. Preserve the initiative pointer across checkpoint-only changes.

## Progressive PBB canvas

Use the published `PBB.md` as the participant's evolving canvas. For writable integrated product work start with the first verified product intent or problem, normally M01. Never wait for PBIs, sequencing or a handoff destination. Skip an empty bootstrap, isolated phases, read-only work and standalone prototype requests without a backlog.

| Trigger | Canvas delta |
| --- | --- |
| M01–M02 | Product intent, evidence, problems, expectations, boundaries and open questions |
| M03 | Personas and relevant journeys |
| M04 | Functionalities, PBIs, rules, acceptance, dependencies and traceability |
| M05–M06 | Value, effort, uncertainty, risks, priority, selected and deferred outcomes |
| M07 | Verified prototype references, disposition and review effects on affected records |
| M08 | Reconcile coverage, decisions, gaps and MVP synthesis |
| Decision, correction or reopened phase | Update affected records and dependent links regardless of phase |

Run once per verified material delta, including decisions before phase completion. Include existing verified records on late entry. Reuse the active PBB ID or allocate a stable unique ID through business-memory before first publication. Skip unchanged content. Never promote partial history to completed records. If blocked, retain verified content and report remaining gaps.

1. For first publication or revision, apply the [incremental structure](../../pbb-design/references/output-contract.md#structure). Missing future sections are expected. Preserve prior IDs, companion content and unaffected links. Reconcile selections only when available.
2. Request preparation through the [attachment protocol](../../business-memory/references/CONSOLIDATION-RULES.md#import-a-working-package). Invoke [pbb-design](../../pbb-design/SKILL.md) with `slice=materialize`, the verified retrieval, stable package ID, approved assets, prior mappings and fresh temporary destination. On `BLOCKED` or `FAILED`, return gaps to the owning phase. On `COMPLETED`, submit the exact working package to business-memory for guarded publication. Never generate a project copy or republish on resume alone.
3. Verify the entry and assets. Record the source semantic revision and resulting locator in change history with the attachment checkpoint. Never feed that checkpoint back as a new semantic delta. Report the verified Markdown link and changes in the next participant message. Apply [consumer eligibility](handoff-contract.md) only at handoff.
   On failure preserve the last valid canvas and saved decisions. Record the pending refresh in `NEXT ACTION`, report affected IDs and retry from verified memory after reconciliation. Never claim a stale version is current or replay discovery.
4. Clean up only authorized disposable files after verifying ownership, real paths, unchanged inventory, no redirections, independent recovery and no consumer dependencies. Preserve originals, user files, permanent prototypes and SDK destinations. If uncertain keep the files and report the remaining action.
