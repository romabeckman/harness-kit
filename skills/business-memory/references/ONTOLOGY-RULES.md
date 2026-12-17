# Business ontology rules

Minimal business profile of the [project-memory ontology](../project-memory/references/ONTOLOGY-RULES.md) `schema_version: 1`. Use the same claim semantics, relations and statuses. This file defines only the business differences; `scripts/memory_graph.py --check` enforces them.

## Storage

- ALLOWED: Optional `knowledge` property inside the `memory` block of canonical records in areas `01`–`05`. Omit it when no consequential claim applies.
- PROHIBITED: `knowledge` in `00-project-status/**`, change, project, root navigation or attachment documents. Development state belongs to [state rules](STATE-RULES.md).
- REQUIRED: Shape `{"schema_version":1,"claims":[...]}` with at least one claim. No `entities` array: the canonical record is the entity, so its `memory.id` and `memory.type` are never duplicated.
- REQUIRED: Keep `memory.edges` as document routing. Express semantic assertions only in claims. Indexes and `--retrieve` never copy knowledge.

## Claims and prose

- REQUIRED: Each claim has exactly `id`, `subject`, `relation`, `object`, `statement`, `kind`, `status`, `evidence`, `derived_from`, `gap`, with the project-memory meaning.
- REQUIRED: `id` is a local `claim:<slug>`. Cite it from another record as `<record-id>#claim:<slug>`.
- REQUIRED: `subject` and a non-null `object` are existing canonical record IDs. Relations apply only between records typed `capability`, `rule`, `contract` or `decision`, using `constrained_by`, `exposes`, `depends_on` or `governed_by` with project-memory endpoint types. Other record types use `relation: null` and `object: null`.
- REQUIRED: The claim `statement` is the single canonical wording. In `## KNOWLEDGE`, the matching `R<n>` clause cites the claim ID (for example ``- **R1** `[claim:refund-window]` ``) and adds no restated assertion. Every claim must be cited there.
- ALLOWED: `R<n>` clauses without claims, for non-consequential detail.

## Kind and authority

| Kind | Business meaning |
|---|---|
| `requirement` | Business intent established by an authorized request, accepted specification or human decision |
| `observation` | Verified delivery result or a cited project-memory claim |
| `hypothesis` | PBB assumption, prototype behavior, model suggestion or inference |

- REQUIRED: A `supported` requirement cites at least one `request`, `specification` or `decision` evidence record. Delivery or code evidence never establishes business authority.
- REQUIRED: A hypothesis is never `supported`. Repetition across generated artifacts never promotes it. Never tag a `## KNOWLEDGE` line citing a `hypothesis` or non-`supported` claim as `[Effective]`; use `[Pending decision]`, `[Hypothesis]`, or `[Pending delivery: change:<id>]` as appropriate.
- REQUIRED: When delivery contradicts intent, keep the requirement and the observation as separate claims.

## Evidence

Each evidence record has exactly `kind`, `source`, `locator`, `snapshot` (`snapshot` may be `null`).

| Kind | Source |
|---|---|
| `request` | Authorized request or message |
| `specification` | PBB, scope-refinement or accepted product specification |
| `decision` | Recorded human decision, quoted exactly when material |
| `execution` | Delivery, release or validation run identifier |
| `project_memory` | Project claim: `source` is `repo:<repo>@<rev>:docs/feature/<file>.md`, `locator` is `<node_id>#<claim-id>` |

- PROHIBITED: `code`, `configuration` and `test_definition` evidence. Cite the owning project-memory claim instead; never copy technical claims.
- REQUIRED: `supported` needs evidence and `gap: null`. `unresolved`, `conflicted` and `stale` need a concrete `gap`. `conflicted` keeps both sources. `stale` keeps the prior evidence.
- REQUIRED: `derived_from` lists premise claims and must not form a cycle. Supported premises alone do not make an inference `supported`.

## Size and completion

- REQUIRED: Count the `knowledge` JSON within the record's 20,000-character limit. Under pressure, keep invariants and exceptions first, then shared contracts and dependencies, then governing decisions.
- REQUIRED: For each scoped capability with knowledge, answer by claim ID or explicit gap: which rule or contract constrains it, which decision governs it, what authority establishes it, and where the evidence is. A missing claim means unknown, not false.
- REQUIRED: Report structural validation separately from evidence assessment. `--check` checks shape and references, not evidence truth.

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
