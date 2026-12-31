
# Canonical knowledge lifecycle

Optional `lifecycle` metadata applies to canonical records in areas `01`?`05`. Omitted metadata defaults to operational `active` without migration. Keep claim maturity in the existing evidence ontology. Delivery and archival follow [CHANGE-LIFECYCLE](CHANGE-LIFECYCLE.md).

| `status` | Meaning |
| --- | --- |
| `draft` | Canonical candidate under review. Use only via explicit initiative or record lookup. |
| `active` | Applicable to current work. |
| `deprecated` | Still applicable with a recorded transition reason. |
| `superseded` | Replaced. Record reason and one `superseded-by` edge to an existing same-type record. Chains must end in operational knowledge. |
| `retired` | No longer applicable. Record reason and preserve history. |

Required `status`. Optional `reason` must be nonempty when present and is required for deprecated, superseded and retired. Optional `business_state` is independent from operational validity.

| Type | Business states |
| --- | --- |
| problem | open, mitigated, resolved, reopened |
| opportunity | identified, prioritized, explored, discarded |
| outcome | expected, measuring, achieved, partially_achieved, missed |
| experiment | planned, running, conclusive, inconclusive |

## Transitions

- Keep initiative-specific proposals in the change or PBB. Use draft only for a reusable canonical candidate with an owner.
- Activate after authority and evidence checks. Update in place when the identity still holds. Record decision, date, source and applicability in EVIDENCE and relevant change history. A supplied reason alone does not establish evidence.
- Deprecate while migration remains in progress. Supersede when a distinct record takes over. Retire when applicability ends without a successor. Remove must routes before superseding, retiring or returning to draft. Retain IDs and qualified links in place.
- Reopen the problem in place when evidence shows recurrence. Reactivate retired knowledge only after fresh authority and applicability review. Never reactivate superseded guidance without resolving the replacement relationship and downstream references.
- Record an evidence-backed observation separately when evaluating an outcome. Delivery alone never establishes achievement or validates a hypothesis.

## Recovery

- Macro omits draft, retired and superseded nodes. Scope indexes preserve their references and edges with optional routing for audit. Operational retrieval and baseline omit these documents. Deprecated records remain applicable and expose lifecycle metadata in retrieval entries.
- `--retrieve --scope <scope> --history` exposes scoped retired and superseded documents under `historical_documents`. Use `--find <qualified-id>` for explicit discovery of any state including global records. Superseded entries identify the successor.
- Initiative Graph indexes operational direct links for active changes. Change retrieval reads the canonical links and surfaces lifecycle and successor for impacted records. Review obsolete direct dependencies before handoff. Archived changes retain original links in their documents.
- Project Federation excludes nonoperational knowledge from lookup candidates. Nano preserves verified external IDs as delivery provenance. Consult the owning Business Memory to determine current validity. The Nano generator checks ID syntax and cannot independently attest applicability or external existence.
- Federated coverage reports an archived change as historical only for its assigned project. Its directly linked domain records qualify as historical when the same Nano node cites the archived change. These references do not extend operational lookup candidates.

## Closeout

Before archival, inspect directly linked durable knowledge. Consolidate approved updates or record a justified disposition. Check pending work, results, reusable findings, replacement links and verified project provenance. Preserve unconfirmed hypotheses as provisional.

If measurement outlives delivery, record the metric, prior baseline, target or unresolved target, observation window, owner, decision rule and evidence locator. Link an authorized follow-up change or an existing tracked initiative with that accountability before archival. Record the transfer in both records. Do not count lack of data as failure or success. Recover results through the follow-up and preserve the original archived account.
