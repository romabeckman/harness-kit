# Rules for docs/adr/DATABASE.md and docs/adr/API-DESIGN.md

Defines conditional templates and rules for service-level physical data dictionaries (`docs/adr/DATABASE.md`) and API contract ADRs (`docs/adr/API-DESIGN.md`). Load this reference only when creating or updating either ADR.

## Applicability & boundaries

- **CONDITIONAL:** Create or update `docs/adr/DATABASE.md` only when the project owns persistent storage/schemas, and `docs/adr/API-DESIGN.md` only when the project exposes or standardizes service APIs. Never create empty placeholders for refactors, scripts, or UI-only changes that do not alter persistence or API contracts.
- **PROHIBITED:** Add a feature `graph` block or `graph.knowledge` to these ADRs; record decisions and evidence in prose and compact tables.
- **BOUNDARY WITH BUSINESS MEMORY:** These ADRs own **service-specific physical schemas** (tables/collections, DBMS column types, PK/FK/indexes/constraints, migrations) and **service-specific endpoints/DTOs/error conventions**. Shared logical entities, canonical attributes, enums, PII/LGPD classification, data ownership, and cross-project exchange contracts belong in Business Memory (`04-architecture/domain-model/` and `04-architecture/contracts/{apis,events,data}/`).
- **LINKAGE:** When Business Memory applies, link verified canonical IDs via YAML `business_refs` per [business references](DOCUMENT-TEMPLATE.md#business-references) (e.g., `business_refs: ["domain-model:order", "contract:orders-api"]`). Keep external IDs out of local `edges` and `## REFERENCES`.
- **STATUS DISCIPLINE:** Explicitly distinguish `planned` (design baseline from `run-downstream` `02 Design`) from `observed` (verified implementation/migrations reconciled after execution). Never mark unbuilt tables or endpoints as `observed`.
- **SIZE BUDGET:** Apply the `20,000`-character whole-file limit per [TOTAL CONTEXT BUDGET](../SKILL.md#total-context-budget). When a dictionary nears the limit, split by domain/module under `docs/adr/database/<module>.md` or `docs/adr/api/<module>.md` and keep an index table in the root ADR.

---

## Template: `docs/adr/DATABASE.md`

REQUIRED: Preserve unaffected sections when updating. Keep UPPERCASE H2 headings and cross-reference `adr:architecture`.

```markdown
---
doc_type: adr
domain: database
stack: [DBMS, ORM/migration tool]
node_id: "adr:database"
tags: [database, data-dictionary, schema, migrations]
business_refs: [] # optional: verified Business Memory IDs, e.g. ["domain-model:order"]
edges:
  - relation: references
    target: "adr:architecture"
updated: YYYY-MM-DD
---
# Database & Data Dictionary

## OVERVIEW
[Max 3 lines: DBMS engine, migration/ORM tool, tenancy/ownership scope, and baseline status (`planned` | `observed`).]

## DATA DICTIONARY

### [table_or_collection_name]
[One line: owning module/aggregate, primary key strategy, and canonical `domain-model:*` ref if applicable.]

| Column / Field | Physical Type | Nullable / Default | Constraints / Indexes / FK | Canonical Ref / PII / Notes |
| --- | --- | --- | --- | --- |
| id | uuid | NOT NULL | PK | `domain-model:<slug>#id` |

## CONCURRENCY, MIGRATION & RETENTION RULES
- **REQUIRED:** [Migration policy, e.g., expand-and-contract, backward-compatible column additions.]
- **REQUIRED:** [Concurrency/locking, soft-delete, audit, PII encryption/redaction, or retention/TTL rules.]
- **PROHIBITED:** [Forbidden persistence patterns, e.g., cross-service direct DB reads or unindexed full-table filters.]

## REFERENCES
- [**ARCHITECTURE.md**](./ARCHITECTURE.md): System layers, persistence boundaries, and module ownership.
```

---

## Template: `docs/adr/API-DESIGN.md`

REQUIRED: Preserve unaffected sections when updating. Keep UPPERCASE H2 headings and cross-reference `adr:architecture`.

```markdown
---
doc_type: adr
domain: api-design
stack: [HTTP/gRPC/GraphQL framework, schema validator]
node_id: "adr:api-design"
tags: [api, contracts, dto, error-handling]
business_refs: [] # optional: verified Business Memory IDs, e.g. ["contract:orders-api"]
edges:
  - relation: references
    target: "adr:architecture"
updated: YYYY-MM-DD
---
# API Design & Contracts

## OVERVIEW
[Max 3 lines: protocol(s), versioning/base path, auth/idempotency convention, and baseline status (`planned` | `observed`).]

## ENDPOINTS & CONTRACTS

| Method & Route / RPC | Request Schema (Key Fields) | Response & Status Codes | Auth / Idempotency | Canonical Contract / Notes |
| --- | --- | --- | --- | --- |
| `POST /v1/orders` | `cartId: uuid`, `items[]` | `201 OrderDTO`; `400`, `409` | Bearer JWT; `Idempotency-Key` | `contract:orders-api` |

## PAYLOAD, PAGINATION & ERROR CONVENTIONS
- **REQUIRED:** [Naming convention (e.g., camelCase JSON, ISO-8601 UTC timestamps, integer minor units for money), pagination/filtering contract, and normalized error envelope.]
- **REQUIRED:** [Compatibility and deprecation rules.]
- **PROHIBITED:** [Forbidden API patterns, e.g., exposing internal DB IDs/PII in error responses or breaking contract changes without version bump.]

## REFERENCES
- [**ARCHITECTURE.md**](./ARCHITECTURE.md): System layers, inbound adapters, and integration boundaries.
```
