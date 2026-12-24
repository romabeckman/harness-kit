# Business Memory Reverse-Engineering Discovery

Use this read-only procedure before the macro proposal when `target` is `business` (or the second pass of `both`). Never write files, create directories, or invent business approvals during discovery.

## 1. Verify explicit destination and source inputs

1. **Destination (`businessRoot`):** Require an explicit path designated by the user for Business Memory. **NEVER** infer `businessRoot` from a software service directory and **NEVER** place it inside `<project-root>/docs/`. Inspect `businessRoot` read-only to classify the baseline:
   - Absent or empty (apart from optional `.git`): **Initial setup**.
   - Existing `00`–`05` files or indexes: **Broad review** (reconcile against live sources without discarding approved domain records).
   - Locally deleted tracked files in Git: **Potential reconstruction** (inspect read-only Git history as leads; never restore automatically).
2. **Source projects (`sourceProjects`):** Require the user to name **which projects** and **their local paths** (plus any optional business docs such as PRDs, specs or diagrams). Verify every path exists and is readable. **NEVER** scan parent folders or unapproved repositories. Record missing or inaccessible paths as explicit gaps.

## 2. Harvest evidence (fast-path first)

For each verified project in `sourceProjects`:

1. **Fast-path (`project-memory`):** Read `docs/.digest.md`, `docs/.graph.json`, `docs/business/intent.md`, `docs/adr/ARCHITECTURE.md`, `docs/adr/TESTS.md`, and relevant `docs/feature/*.md` when present. Do not rescan raw source code where verified project memory already answers the question.
2. **Fallback (undocumented or stale projects):** Inspect root `README.md`, manifests, entrypoints, API routes/controllers, domain models, event/message schemas, persistence schemas and test suites read-only. Skip generated output, vendored dependencies, caches and `docs/harness-history/**`.
3. **Supplied business documents:** Read user-provided PRDs, policies, architecture diagrams or glossaries separately and preserve their authority distinction from code.

## 3. Epistemic qualification (HARD RULE)

Code, configuration and tests **never** establish approved business rules on their own ([CONSOLIDATION-RULES](../../business-memory/references/CONSOLIDATION-RULES.md)). Classify every discovered item explicitly:

| Status | Meaning | Permitted in Business Memory without extra approval |
| --- | --- | --- |
| `documented` | Backed by an authoritative business document supplied by the user | Candidate `requirement` / rule (still reviewed at the gate) |
| `observed` | Demonstrated in running code, schemas, contracts or tests | `observation` only (current operational behavior, **not** approved policy) |
| `hypothesis` | Inferred intent, boundary or persona without explicit confirmation | Provisional `hypothesis` pending human validation |
| `conflict` | Code contradicts another service, doc or existing Business Memory record | Surface both sources; hold resolution for the domain owner |
| `unknown` | Material domain question with no evidence in supplied sources | Record as explicit gap / open question |

## 4. Map to Business Memory areas (`00`–`05`)

Propose canonical owners only where grounded evidence warrants them (never pre-create empty folders):

- **`00-project-status/`** — `overview.md`, `projects/<project-id>.md` (one per verified source project + planned `local-memory` links).
- **`01-business/`** — `strategy/`, `glossary/`, `capabilities/` (operational slices), `rules/` (marking `observed` vs. `documented`).
- **`02-processes/<scope>/`** — cross-service business flows and Scope Graphs.
- **`03-product/`** — `product-briefs/`, `requirements/`, `user-journeys/`, `testing/` (only when grounded by evidence).
- **`04-architecture/`** — `system-landscape/`, `bounded-contexts/`, `decisions/`, `contracts/{apis,events,data}/` (highest-confidence reverse-engineering layer).
- **`05-knowledge/`** — `known-limitations/`, `patterns/` (only when grounded).

**PROHIBITED in reverse-engineering:** fabricate `00-project-status/changes/`, invent `pbb/` packages, create `UPSTREAM CHECKPOINT`, or copy service-internal implementation details that belong in `project-memory`.

## 5. Build the coverage matrix

Produce a five-column table reconciling every verified source project and supplied business document:

| Source project / doc | Discovered capability, contract or rule | Proposed Business Memory owner | Epistemic status (`documented` \| `observed` \| `hypothesis` \| `conflict`) | Notes / gaps |
| --- | --- | --- | --- | --- |

Confirm every project in `sourceProjects` and every supplied document appears in the matrix before moving to the macro proposal.
