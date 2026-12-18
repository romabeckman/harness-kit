# Concurrency, Baseline Reconciliation, and Failure Recovery

`run-upstream` supports two concurrent collaboration dimensions simultaneously without lock servers, databases, or parallel domain copies: (1) **parallel initiatives** on the same domain scope (for example `change:chg-001` and `change:chg-002` both evolving `checkout`), and (2) **multiple participants/sessions** editing the same `change:<id>`.

## Isolation of parallel initiatives

- Every distinct initiative owns its own `00-project-status/changes/<change-id>.md` record, `## UPSTREAM CHECKPOINT`, working hypotheses, and `<work-repository>/docs/pbb/<pbb-id>/` package.
- Parallel changes read the same canonical `01`–`05` baseline; **never duplicate domain records** per initiative and **never auto-merge initiatives** that share a scope name.
- Link explicit inter-initiative relationships in `memory.edges` (`depends-on`, `conflicts-with`, `coordinates-with`, `split-from`) while retaining at least one edge to a canonical `01`–`05` domain record.

## Mandatory 6-step reconciliation protocol

Execute reconciliation (1) on session **resume**, (2) **before consolidating** durable domain records, (3) **before publishing a checkpoint** claiming reconciled shared knowledge, and (4) **before `09 — Handoff`**:

1. **Fetch live baseline and change packet.** Verify VCS remote sync health (when configured and authorized) and run `memory_graph.py <business-root> --retrieve --change <change-id>` to inspect `baseline_fingerprint`, `reconciliation` (`scope_baseline_drifted`, `drifted_records`, `added_scope_records`, `stale_phase_candidates`, `handoff_stale`, `remote_provisional`, `needs_reconciliation`), `cross_change_relations`, `concurrent_changes` (`classification`: `contradictory`, `dependent`, `target_overlap`, `scope_overlap`), and `domain_claim_conflicts`.
2. **Track per-record baseline snapshots.** Record consulted/governed domain record fingerprints in `- Baseline snapshots: <record-id>=<16-hex-fp>, ...` inside `## UPSTREAM CHECKPOINT` so later changes to unrelated records in the same scope do not invalidate the whole initiative. Before modifying shared domain records, run `--retrieve --impact <record-id>` to inspect `stale_phase_candidates` across sibling changes.
3. **Compare three states.** Diff recorded `Baseline revision` / `Last reconciled revision` / `Baseline snapshots`, live shared domain records, and the initiative's proposed updates alongside active `concurrent_changes`.
4. **Classify semantic compatibility.** Evaluate rule meanings, states, journeys and constraints. Before concluding impact, apply [read temperature](../../business-memory/references/INDEX-RULES.md#read-temperature) to every Warm summary in the current packet, including pending and scope-only peers. After [incremental history](../../business-memory/references/INDEX-RULES.md#incremental-history), revisit these summaries in the merged or refreshed packet. Account for each relevant finding by ID, applicability and decision impact. Flag unresolved evidence gaps.
5. **Apply selective invalidation and guarded writes.** Mark **only** genuinely affected completed phases `stale` (guided by `stale_phase_candidates`, leaving unaffected phases `completed`). Re-evaluate `stale` phases before handoff; `memory_graph.py --check` mechanically rejects `Handoff: completed` (`M09`) if any `Baseline snapshots` entry or 16-hex `Last reconciled revision` is stale against live domain records.
6. **Persist reconciliation outcome.** Refresh `Last reconciled revision` (16-hex `baseline_fingerprint`—because `memory_graph.py` checks scope drift against 16-hex `baseline_fingerprint`—or `provisional:<token>` when remote baseline is unavailable; record VCS commit SHAs in `Artifact`, `Sync`, and `## EVIDENCE`) and `Baseline snapshots`, update `## EVIDENCE` and `## HISTORY`, and publish indexes.

## Concurrent situation handling matrix

| Situation | Required handling |
| --- | --- |
| **Independent changes** | Consolidate and checkpoint without blocking unrelated initiatives. |
| **Complementary changes** | Reconcile non-conflicting atomic `R1…` clauses in place (preserving attribution markers for each `change:*`) and confirm with participant. |
| **Contradictory rules or decisions** | Preserve both proposals in their respective `change` records; set `Consolidation: conflict_blocked` (and ontology `status: "conflicted"` with both evidence sources when applicable); **never overwrite** the canonical rule; request an explicit human decision. |
| **Outdated baseline** | Inspect `reconciliation.drifted_records` and `stale_phase_candidates`; transition only impacted phases to `stale` and re-verify before handoff. |
| **Cross-change dependency** | Add `depends-on` edge between changes, update `00-project-status/dependencies.md` when durable, and revisit `06 — Sequencing`. |
| **Overlapping scope** | Surface `concurrent_changes` (`target_overlap` / `scope_overlap`) and propose coordination, scope split, or explicit human unification—never merge changes automatically. |
| **Git / fingerprint conflict on write** | Abort overwrite on `--expect` mismatch or non-fast-forward VCS push, reload live file(s), merge compatible updates preserving both participants' history, and escalate divergent decisions to human review. |
| **Remote baseline unavailable** | Allow provisional work (`Last reconciled revision: provisional:<token>`, `Sync: local_only`, `shared_complete: false`); never claim reconciliation complete or mark `09 — Handoff` `completed`. |

## Same-change concurrency protocol (two editors on one `change`)

Markdown `Checkpoint revision` is an informational sequence counter, not a lock. Enforce optimistic concurrency on every write:

1. **Pre-write check (before touching disk):** Run `memory_graph.py <business-root> --check --expect <change-id>=<read-fingerprint>` (plus `--expect <domain-id>=<read-fingerprint>` for any canonical record being updated).
2. **On mismatch (`exit code 2`):** Do **not** overwrite the file. Re-read the live `change` record via `--retrieve --change <change-id>`:
   - **Compatible concurrent edits** (for example, Participant B added evidence/history or completed an orthogonal section): merge non-destructively, retaining **all** `## HISTORY` entries, human decisions, and evidence from both participants, and set `Checkpoint revision` to `live_revision + 1`.
   - **Divergent concurrent edits** (contradictory decisions, incompatible `Selected PBIs`, or conflicting phase dispositions): preserve both positions in `## CURRENT STATE` / `## HISTORY`, keep affected phase `awaiting_review` or `blocked`, and ask the participant to resolve before promoting.
3. **Write & post-write index verification:** Write the updated Markdown file(s), then run `memory_graph.py <business-root> --write --expect <change-id>=<written-fingerprint>` followed by `--check` (and non-forced VCS push when authorized).

## Failure recovery playbooks (no false shared checkpoints)

- **Consolidation failure:** Write the `change` checkpoint with `Consolidation: failed`, record the error and pending target records in `## NEXT ACTION`, and retry consolidation on resume (`shared_complete` remains `false`; `Handoff: completed` is blocked).
- **Two-repository partial publication:** When `<work-repository>` (`docs/pbb/<pbb-id>/`) and `<business-repository>` are separate, **publish the recoverable artifact revision first**, then write `<work-repo>@<rev>:docs/pbb/<pbb-id>/PBB.md` (`Artifact availability: shared`) to the `change`. If artifact publication fails, keep `unpinned:docs/pbb/...` with `Artifact availability: local_only`. If `<business-repository>` sync fails after artifact publication, set `Sync: failed`, record the pinned artifact locator locally, and reconcile remote sync on resume.
- **Unavailable working artifact on resume:** Preserve the recorded `Artifact` locator (never clear it to `none`), set `Artifact availability: unavailable`, resume business-level facilitation from semantic synthesis in the `change`, and block file-level PBB/prototype edits and `Handoff: completed` until access is restored.
