# Initiative knowledge

Apply [evidence privacy](DOCUMENT-CONTRACT.md#evidence-privacy) before preparing any candidate or delta, including partial history. Literal retention below applies only to permitted content. On resume select the latest relevant records and inspect only history for affected IDs, unresolved decisions and supersessions.

Use after bootstrap establishes an upstream checkpoint. The [phase contract](../../run-upstream/references/phase-contract.md) owns phase behavior and payload semantics. The caller provides one phase envelope per material decision, pause, result or revision. Preserve exact answers, alternatives, exceptions, evidence, affected IDs and unresolved items. Never promote an assumption merely because its phase finished.

## Phase acceptance

For each new completion of 01–08 use one matching `COMPLETED` phase delta. Include a `decision` with the verified participant answer in `content.answer`, `content.accepted_phase` equal to the two-digit phase, and `authority: human` (also accepts `user` or `human-validated decision`). Link its ID through an evidence item's `affected_ids` and supply the source `locator`. Verify that the source explicitly accepts this phase and revision. A role or answer to an individual question cannot establish that acceptance. Without acceptance retain `awaiting_review`. Existing completions remain readable.

## Managed operations

For integrated writes (except new prototypes, which allocate their own operation), including M00, use `python scripts/workspace_temp.py create <business-root> change:<id>` from this skill. Use the returned absolute `work` directory as `<op>` for a single publication. It lives in Git-ignored `.temp/<change-id>/<operation-id>/`. Never create loose temporary files in a checkout or persist scratch locators as evidence. In read-only sessions skip creation and cleanup.

- Use `<op>/candidate.md`, `<op>/delta.json` and `<op>/package/` as applicable. Keep any other generated inputs in this operation and remove only verified disposable inputs you created. Use separate operations for attachment and semantic writes.
- Successful managed CLI publications remove unchanged consumed files and empty operation directories. On `cleanupPending` report the path and reason. Preserve uncertain files and unfinished operations. Never replay a successful write to clean up.
- On resume run `workspace_temp.py inspect <business-root> change:<id>`. Use `recover <business-root> change:<id> --work <op>` for a known interrupted operation. Reconcile unpublished inputs with the current checkpoint and revision before retrying. For a verified receipt run `cleanup <business-root> change:<id> --work <op>` with cleanup authority. For your own abandoned operation containing only its owner marker run `cancel <business-root> change:<id> --work <op>`. Never sweep by age or delete another operation.

## CLI

Use `scripts/initiative_memory.py <operation> <business-root> change:<id>`. Use [managed operations](#managed-operations) for candidate and delta inputs. Resolve authority and write permissions first.

1. **Resume.** Use `memory_graph.py <business-root> --retrieve --change change:<id>` for scoped routing, then `retrieve` for the selected initiative. The current change owns next action and progress. Interpret `records` as latest completed versions by (kind, ID), qualified by their authority. Inspect relevant history for open questions, partial work and superseded decisions. A missing referenced partition is a blocker. Do not fall back to packages.
2. **Prepare.** Retain the read fingerprint or run `snapshot` before working. Reconcile baseline drift. Copy the current change verbatim into a candidate, retain its initiative pointer, update the checkpoint once, and increment its revision by one. Use complete replacement records for affected identities only. For completed decisions preserve the literal response in `content.answer`. Keep incomplete responses in partial history. Retire records explicitly in their content. Omission never deletes an ID. Keep stable IDs and reference endpoints across revisions. Do not write the checkpoint separately for this delta.
3. **Persist.** Run `publish <business-root> change:<id> --candidate <change.md> --delta <phase.json> --expect <fingerprint>`. Record BLOCKED and FAILED envelopes as partial history without replacing completed records. Persist a literal participant response with its phase and decision identity before resuming that question. Keep non-recoverable external content inline or supply verified immutable evidence. Publish binary prototypes via the [attachment protocol](CONSOLIDATION-RULES.md#import-a-working-package) before claiming them available. Preserve their verified locators and report pending attachments explicitly.
4. **Verify.** Re-read the affected records and evidence. Check coverage against the inputs, including relationships, omitted material and unknowns. Run graph checks before handoff. A hash proves integrity only. Confirm authority, review, scope and availability independently. Read-only callers must report unpersisted changes.

Success for snapshot and publish is `{"status":"COMPLETED","change_id":"change:<id>","revision":1,"fingerprint":"<hex>"}`. Retrieve adds `history` (oldest first) and `records` arrays. Failure returns `{"status":"BLOCKED","reason":"<reason>"}` and exit code 2. Do NOT output conversational text.

## Storage and recovery

Immutable JSON attachments live in `00-project-status/initiatives/<id>/<sha256>.json`. Each holds owner, checkpoint revision, previous digest or null, and the original phase delta. The owning change stores one script-managed head and its semantic revision on the same line, `<!-- initiative: <sha256> --> <!-- semantic-rev: <revision> -->`. The revision must match the linked partition even when the checkpoint advances independently. Legacy digest-only pointers remain readable and acquire the revision on the next semantic publication. Preserve it across unrelated checkpoint updates, attachment publication and archival. Keep the linked partitions with the same revision of the repository. No other pointer or execution state is authoritative.

Publish writes the immutable partition first and atomically switches the owner under the existing publication lock. Handled failures restore the owner and regenerate indexes. After interruption, an unlinked partition is uncommitted. Never infer a newer state from its filename. Retry the exact candidate and delta to repair derived indexes after a committed switch. For concurrent edits, reload and reconcile before retrying. Never discard unpersisted evidence or edit a partition in place.

## Incremental canvas delivery

Provide the verified revision, selected scope, authorized assets and isolated working destination to the caller for [PBB composition](../../pbb-design/SKILL.md#incremental-slices-and-resume). Recheck the initiative fingerprint before [publication](CONSOLIDATION-RULES.md#import-a-working-package). A failed projection blocks the destination, never initiative recovery. For authorized migration, inventory only selected historical sources in a dry run, reconcile gaps and preserve original locators and evidence.
