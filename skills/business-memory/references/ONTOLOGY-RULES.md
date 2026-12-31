# Business ontology rules

Minimal business profile of the [project-memory ontology](../../project-memory/references/ONTOLOGY-RULES.md) (`schema_version: 1`). Claim semantics, relations, and statuses match `project-memory`; this file specifies only business-domain rules enforced by `scripts/memory_graph.py --check`.

## Storage

- **ALLOWED:** Optional `knowledge` property inside the `memory` JSON block of canonical records in areas `01`–`05`; omit when no consequential claim applies.
- **PROHIBITED:** `knowledge` in `00-project-status/**`, `change`, `project`, root navigation, or attachment documents (development state belongs to [CHANGE-LIFECYCLE](CHANGE-LIFECYCLE.md) and [UPSTREAM-CHECKPOINT](UPSTREAM-CHECKPOINT.md)).
- **REQUIRED:** Shape `{"schema_version":1,"claims":[...]}` with `>= 1` claim. Omit `entities` (the canonical record is the entity, so `memory.id` and `memory.type` are never duplicated).
- **REQUIRED:** Keep `memory.edges` strictly for document routing; express semantic assertions only in `claims`. Indexes and `--retrieve` never copy `knowledge`.

## Claims and prose

- **REQUIRED:** Every claim contains exact keys: `id`, `subject`, `relation`, `object`, `statement`, `kind`, `status`, `evidence`, `derived_from`, `gap`.
- **REQUIRED:** `id` is a local `claim:<slug>`; cite it from another record as `<record-id>#claim:<slug>`.
- **REQUIRED:** `subject` and non-null `object` are existing canonical record IDs. Relations (`constrained_by`, `exposes`, `depends_on`, `governed_by`) apply only between `capability`, `rule`, `contract`, or `decision` records following `project-memory` endpoint types; other record types use `relation: null` and `object: null`.
- **REQUIRED:** `statement` holds the single canonical wording. In `## KNOWLEDGE`, the matching `R<n>` clause cites the claim ID (e.g., ``- **R1** `[claim:refund-window]` ``) with no restated assertion; every claim must be cited there.
- **ALLOWED:** `R<n>` clauses without claims for non-consequential detail.

## Kind and authority

| Kind | Business meaning |
| --- | --- |
| `requirement` | Business intent established by an authorized request, accepted specification, or human decision |
| `observation` | Verified delivery result or cited `project-memory` claim |
| `hypothesis` | PBB assumption, prototype behavior, model suggestion, or inference |

- **REQUIRED:** A `supported` `requirement` cites at least one `request`, `specification`, or `decision` evidence record. Delivery or code evidence never establishes business authority; `ai-agent` alone never establishes business authority.
- **REQUIRED:** A `hypothesis` is never `supported`; repetition across generated artifacts never promotes it. Never tag a `## KNOWLEDGE` line citing a `hypothesis` or non-`supported` claim as `[Effective]` — use `[Pending decision]`, `[Hypothesis]`, or `[Pending delivery: change:<id>]`.
- **REQUIRED:** When delivery contradicts intent, keep `requirement` and `observation` as separate claims.

## Evidence

Each evidence entry has exact keys `kind`, `source`, `locator`, `snapshot` (`snapshot` may be `null`), plus optional `role` (a canonical role slug per [document contract](DOCUMENT-CONTRACT.md#canonical-roles-and-lgpd-attribution)):

| Kind | Source |
| --- | --- |
| `request` | Authorized request or message |
| `specification` | PBB, `scope-refinement`, or accepted product specification |
| `decision` | Recorded human decision (quoted exactly when material) |
| `execution` | Delivery, release, or validation run identifier |
| `project_memory` | Project claim: `source` = `repo:<repo>@<rev>:docs/feature/<file>.md`, `locator` = `<node_id>#<claim-id>` |

- **PROHIBITED:** `code`, `configuration`, and `test_definition` evidence (cite the owning `project-memory` claim instead; never copy technical claims).
- **REQUIRED:** `supported` requires non-empty `evidence` and `gap: null`. `unresolved`, `conflicted`, `stale`, and `superseded` require a concrete `gap`. `conflicted` retains both sources; `stale` and `superseded` retain prior evidence (`superseded` denotes an explicitly revoked or replaced rule/claim retained for history).
- **REQUIRED:** `derived_from` lists premise claims and must be acyclic. Supported premises alone never make an inference `supported`.

## Size and completion

- **REQUIRED:** Count `knowledge` JSON inside the record's 20,000-LF-character limit. Under budget pressure, retain invariants and exceptions first, then shared contracts and dependencies, then governing decisions.
- **REQUIRED:** For each scoped capability with `knowledge`, answer by claim ID or explicit `gap`: (1) which rule/contract constrains it, (2) which decision governs it, (3) what authority establishes it, and (4) where the evidence is. A missing claim means unknown, not false.
- **REQUIRED:** Report structural validation separately from evidence assessment; `--check` verifies shape and references, not evidence truth.

## Example

Illustrative only; not domain evidence.

````markdown
# Refund eligibility

```memory
{"id":"rule:refund","type":"rule","scopes":["payment"],"knowledge":{"schema_version":1,"claims":[{"id":"claim:refund-window","subject":"capability:refund","relation":"constrained_by","object":"rule:refund","statement":"Refunds are eligible within 7 calendar days of settlement.","kind":"requirement","status":"supported","evidence":[{"kind":"decision","source":"decision:fin-12","locator":"Finance approval note","snapshot":null}],"derived_from":[],"gap":null},{"id":"claim:partial-proration","subject":"rule:refund","relation":null,"object":null,"statement":"Proposed: partial refunds preserve original tax proration.","kind":"hypothesis","status":"unresolved","evidence":[],"derived_from":[],"gap":"Finance must approve proration scope."}]}}
```

## KNOWLEDGE
- **R1** `[Effective]` `[claim:refund-window]`
- **R2** `[Pending decision]` `[claim:partial-proration]`
````
