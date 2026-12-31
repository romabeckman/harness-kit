# Read-only audit checklist (`review`)

Audit the selected scope without writing files:

1. Run `python scripts/bm.py check <root>`, `bm.py coverage <root>`, and `bm.py pending <root>` (verifying graph reachability, staging-to-canonical promotion findings: `UNCONSOLIDATED_ARCHIVED_CHANGE`, `UNCONSOLIDATED_ARCHITECTURE_ATTACHMENT`, `MISSING_TEST_CATALOG_PROMOTION`, `UNREGISTERED_LOCAL_PROJECT`, `PROTOTYPE_REVIEW_STATUS_MISMATCH`, plus open change/domain pending items).
2. Check whole-file LF budgets (`<= 20,000`; `.digest.md <= 5,000` & `< 60` lines).
3. Verify domain-wide `scopes: []` records are routed to governed scopes (`read: must | optional`).
4. Verify evolved rules/policies/capabilities/requirements use numbered atomic clauses (`R1…`) with active/incoming obligations first.
5. Verify non-empty semantic `edges` on `change` records targeting non-status domain records.
6. Verify qualified `## EVIDENCE` locators and explicit gaps.
7. Verify `.digest.md` routing pointers (`.graph.json`, `00-project-status/overview.md`, and the entry-root `.local-memory.toml` reminder).
8. Verify `DELIVERY PROGRESS` parity on active/reopened changes.
9. Verify the Scope Graph's `changes` continuity (`pending`, `in_progress`, `archived`).
10. Verify `knowledge` claim status, authority, and `gap` completeness per [ontology rules](ONTOLOGY-RULES.md).
11. Verify project-record and local `.local-memory.toml` parity (flag any `project:*` record missing a local link or local mapping missing a canonical record, noting risk to memory recording and future sync).
12. Identify unarchived terminal changes ready for the Archival Gate, prototype archival candidates (superseded/rejected, terminal-change, or orphaned/unreferenced `retained` prototypes per [CHANGE-LIFECYCLE](CHANGE-LIFECYCLE.md#prototype-archival-gate-and-removal-triggers)), plus stale, conflicted, superseded, or orphaned records.
13. Recommend non-destructive repairs only.
