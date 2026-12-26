# Business Memory Setup, Mapping & Discovery

Use this procedure in Phase 2 when `target` is `business` (or the second pass of `both`). Route all Business Memory writes through `business-memory` and all `.local-memory.toml` cache writes through `local-memory` (never handcraft orientation files or `.graph.json`). Honor read-only / proposal-only requests by skipping setup and link writes and recording them as planned actions.

## 1. Check and initialize Business Memory & `.local-memory.toml`

1. Inspect the current execution directory (`entryRoot`) with `local-memory` `check <entryRoot>` ([cache contract](../../local-memory/references/cache.md)).
2. Evaluate the result:
   - **`COMPLETED` (memory and `.local-memory.toml` already exist):** Reuse the verified `businessRoot` and existing `.local-memory.toml`. Classify baseline read-only (`Broad review` for existing `00`–`05` content; `Potential reconstruction` if tracked files were deleted locally in Git).
   - **`MISSING` (Business Memory and/or `.local-memory.toml` missing in current directory):**
     - Resolve `businessRoot` as a **direct child** of `entryRoot` (e.g., `<entryRoot>/business-memory`). **NEVER** place `businessRoot` inside a software project's `<project-root>/docs/` and **NEVER** infer it from an unrelated service directory.
     - In interactive mode, if `businessRoot` was not already supplied, propose `<entryRoot>/business-memory` (or ask for the direct-child folder name) and confirm before running setup. In autonomous mode, STOP without writing if `businessRoot` is ambiguous.
     - Unless read-only, invoke **`business-memory` `setup`** (`python <business-memory>/scripts/setup_memory.py <businessRoot> --entry-root <entryRoot>` per [setup procedure](../../business-memory/references/DOCUMENT-CONTRACT.md#setup-procedure)). This creates missing orientation (`AGENTS.md`, `README.md`, `.digest.md`, `00-project-status/overview.md`), builds and checks `.graph.json`, and initializes `.local-memory.toml` in `entryRoot` with `[business-memory].path`.
     - Verify exit 0 (`COMPLETED`). On `BLOCKED`, report `stage` and `reason` and resolve before continuing.
   - **`BLOCKED`:** Report the exact validation error and ask only for the required correction before continuing.

## 2. Collect related project paths & map in `.local-memory.toml`

1. Request **all related software project paths** (`sourceProjects`) — plus any optional business documents (PRDs, policies, specs, diagrams, glossaries) — if not already supplied.
   - Ask in one clear prompt in interactive mode; STOP and wait for the list before mapping.
   - In autonomous mode, STOP without writing if `sourceProjects` is missing or ambiguous.
2. Verify every supplied path exists and is readable. **NEVER** scan unapproved parent folders or unrelated repositories. Record missing or inaccessible paths as explicit gaps.
3. For each verified project in `sourceProjects` (unless read-only):
   - Resolve its `project:<id>` (reuse an existing canonical project record in `00-project-status/projects/` if present, or derive and confirm a lowercase kebab-case `project:<id>` from the checkout identity).
   - Register the local mapping in `.local-memory.toml` through **`business-memory` / `local-memory`** ([cache contract](../../local-memory/references/cache.md)):
     - Run `local_memory.py link <projectRoot> --business-root <businessRoot> --entry-root <entryRoot> --project-id project:<id>` so both the workspace `.local-memory.toml` (`[projects."project:<id>"]`) and the project `.local-memory.toml` (`[business_memory]` + `[project]`) are written.
     - Verify the link with `local_memory.py check <projectRoot>`.
     - On conflict or failure, report the affected project and resolution needed without overwriting unrelated TOML silently.
   - Plan the matching canonical federation record `00-project-status/projects/<id>.md` for consolidation so `.local-memory.toml` and Business Memory federation stay aligned (avoiding `UNREGISTERED_LOCAL_PROJECT`).

## 3. Harvest evidence from all mapped projects (fast-path first)

For each verified project in `sourceProjects` (read-only inspection):

1. **Fast-path (`project-memory`):** Read `docs/.digest.md`, `docs/.graph.json`, `docs/business/intent.md`, `docs/adr/ARCHITECTURE.md`, `docs/adr/TESTS.md`, and relevant `docs/feature/*.md` when present. Do not rescan raw source code where verified project memory already answers the question.
2. **Fallback (undocumented or stale projects):** Inspect root `README.md`, manifests, entrypoints, API routes/controllers, UI screens/flows, domain models, event/message schemas, persistence schemas, and test suites read-only. Skip generated output, vendored dependencies, caches, and `docs/harness-history/**`.
3. **Supplied business documents:** Read user-provided PRDs, policies, architecture diagrams, or glossaries separately and preserve their authority distinction from code.

## 4. Epistemic qualification (HARD RULE)

Code, configuration, and tests **never** establish approved business rules on their own ([CONSOLIDATION-RULES](../../business-memory/references/CONSOLIDATION-RULES.md)). Classify every discovered item explicitly:

| Status | Meaning | Permitted in Business Memory without extra approval |
| --- | --- | --- |
| `documented` | Backed by an authoritative business document supplied by the user | Candidate `requirement` / rule (still reviewed at the gate) |
| `observed` | Demonstrated in running code, schemas, contracts, or tests | `observation` only (current operational behavior, **not** approved policy) |
| `hypothesis` | Inferred intent, boundary, or persona without explicit confirmation | Provisional `hypothesis` pending human validation |
| `conflict` | Code contradicts another service, doc, or existing Business Memory record | Surface both sources; hold resolution for the domain owner |
| `unknown` | Material domain question with no evidence in supplied sources | Record as explicit gap / open question |

## 5. Plan comprehensive Business Memory population (`00`–`05`)

After mapping all projects, plan thorough population across the majority of applicable Business Memory areas wherever grounded evidence exists (avoid leaving only a bare skeleton, while never creating empty placeholder files without evidence):

- **`00-project-status/`** — enrich `overview.md`, create `projects/<project-id>.md` for every mapped project, and populate `dependencies.md` / `risks.md` when cross-project evidence supports them.
- **`01-business/`** — `strategy/vision.md` (with `Is / Is Not / Does / Does Not` boundaries when evidenced), `glossary/`, `capabilities/` (operational slices), `rules/` (explicitly marking `observed` vs. `documented`), and `policies/` when grounded.
- **`02-processes/<scope>/`** — cross-service and end-to-end business flows with Scope Graphs (`02-processes/<scope>/.graph.json` generated by `memory_graph.py`).
- **`03-product/`** — `product-briefs/`, `requirements/`, `user-journeys/`, `design/` (`DESIGN.md` / `EXPERIENCE.md` when UI/UX evidence exists), and `testing/` (when durable acceptance/E2E test scenarios exist).
- **`04-architecture/`** — `system-landscape/`, `bounded-contexts/`, `domain-model/`, `decisions/`, and `contracts/{apis,events,data}/` (highest-confidence reverse-engineering layer).
- **`05-knowledge/`** — `patterns/`, `known-limitations/`, and `best-practices/` when grounded by observed evidence.
- **Root orientation** — enrich `AGENTS.md`, `README.md`, and `.digest.md` with discovered domain context, then regenerate and validate all derived `.graph.json` indexes via `business-memory` (`memory_graph.py --write --check`).

**PROHIBITED in reverse-engineering:** fabricate `00-project-status/changes/`, invent `pbb/` packages, create `UPSTREAM CHECKPOINT`, or copy service-internal implementation details that belong in `project-memory`.

## 6. Build the coverage matrix

Produce a five-column table reconciling every mapped project and supplied business document:

| Source project / doc | Discovered capability, contract or rule | Proposed Business Memory owner | Epistemic status (`documented` \| `observed` \| `hypothesis` \| `conflict`) | Notes / gaps |
| --- | --- | --- | --- | --- |

Confirm every mapped project in `sourceProjects` and every supplied document appears in the matrix before advancing to Phase 3 (Macro Proposal & Review Gate) and Phase 4 (Memory Construction).
