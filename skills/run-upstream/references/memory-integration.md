# Integrated sessions only

Ask [business-memory](../../business-memory/SKILL.md) for the authorized scope, guardrails, baseline and change. Apply its reading policy. Treat project learning proposals as unapproved inputs. Use [initiative memory](../../business-memory/references/INITIATIVE-MEMORY.md) for phase data.

| Event | Required action |
| --- | --- |
| Start or resume | Retrieve current semantic records, pending questions, evidence and historical decisions for the selected change. If a legacy initiative lacks essential records, report a migration gap. NEVER infer missing decisions from a published package or search project PBB directories. |
| Phase 01–08 or participant decision | Take a semantic snapshot before edits. Submit the [phase result](phase-contract.md) and [milestone delta](milestone-contract.md) as one guarded initiative publication. Include exact answers and provenance. Keep prior checkpoint pointers in drafts. Failed and blocked results preserve partial evidence without replacing verified records. |
| Phase 07 | Apply [prototype publication](#prototype-publication) before publishing semantic results with new prototype references. |
| Review or handoff | Verify scope, semantic coverage, authority, asset availability and baseline. Check the last verified canvas against affected records and the requested destination. |
| Read-only or failure | Report non-persistence or last verified revision and unresolved gaps. Preserve pending files. Reconcile before retrying. |

Keep each guarded attachment operation separate from semantic confirmation. If attachment staging requires a checkpoint, keep review and handoff pending until the semantic record references verified files. Never reuse a stale fingerprint or mark a partial publication ready. Preserve the initiative pointer across checkpoint-only changes.

## Interview continuity

1. At M00, once the change and scope are known, seed the [change interview](../../business-memory/references/STATE-RULES.md#interview) with an ordered set of relevant initial questions from known gaps and upcoming decisions. Skip personal preferences and environment setup. For an existing change read its actual Markdown section alongside scoped initiative history before asking anything. Recover earlier questions and answers from evidence when the section is absent. Never invent previous exchanges.
2. Reconcile after every participant response, specialist result, revised decision or scope change. Apply out-of-order answers to all matching rows, including planned questions. Keep incomplete answers and identify only the missing detail. Keep unanswered questions across pauses and interviews with other roles. A recommendation or elapsed time cannot settle a question. On conflicting answers preserve both sources and request clarification.
3. Update priorities, clarify wording and add newly discovered questions. Preserve answered rows while relevant. Remove obsolete rows from the change, recording their IDs and reason in history. Retain prior exchanges in initiative history. When meaning changes, retire the old ID and create a new one.
4. Select one actionable question for the current turn. Save its wording as asked and point the next action to it in the same guarded change candidate as the milestone. Use the existing phase envelope's singular `question` for the current prompt only. Keep other pending rows available for later. If the participant pauses, preserve the outstanding question and leave future prompts planned. On resume offer the next applicable gap without repeating settled items. Never infer phase approval from an answer.
5. Before saving, compare INTERVIEW, NEXT ACTION, BLOCKERS and the checkpoint against the same evidence. Match authorization by change, target, selected PBIs, revision and local or shared scope. Close only the matching question, cite the decision and point NEXT ACTION to the next unresolved item or the separate invocation. Keep distinct pending reviews visible. Reopen affected questions if the binding changes. Verify the saved rows before yielding. For concurrent updates reload and reconcile by ID and meaning before retrying. On failure disclose the unsaved questions and answers. In read-only mode keep proposed edits in the response only.

## Prototype publication

Derive the active README and sibling HTML from the verified publication result. Reuse the complete locator including both change ID and variant slug in the checkpoint, TRACEABILITY, EVIDENCE and PBB links. Resolve relative links from their owning file. Open both files and verify the PBB backlink when present. Repair discrepancies before confirming M07. On resume with pending review and unavailable browser, follow [participant review](phases/07-prototyping.md#browser-unavailable) before closing the phase.

1. For a new or changed variant, stage in a fresh temporary directory outside both repositories. Track the exact directory created by this execution. With an active PBB, stage inside an isolated export of that package and preserve its ID and companions. With an unchanged verified locator, reuse it and skip attachment publication.
2. Request guarded attachment publication through [business-memory](../../business-memory/references/CONSOLIDATION-RULES.md#import-a-working-package). Verify the returned specification and entry locators. Refresh the fingerprint for the [facilitation cycle's semantic checkpoint](../SKILL.md#facilitation-cycle-every-phase). On failure preserve the working variant and follow [recovery](concurrency.md). Record the gap without claiming the variant is available.
3. After the semantic checkpoint, request review if pending. Treat later human disposition as a separate semantic delta. On correction reopen only impacted phases and invalidate stale handoffs.
4. After publication and checkpoint verification, switch review and continuation references to the published locators. Remove the temporary directory created for this variant only after verifying its resolved path and confirming that every file is published, reproducible from the published package, or disposable output created by this execution. Preserve the directory if review or recovery still references it, ownership is uncertain, or it contains user files or unpublished changes. If cleanup fails, report the remaining path and reason. Keep the verified publication.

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
