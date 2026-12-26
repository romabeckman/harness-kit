# Internal Code Design & Tactical Specification (`02 Design`)

Define how each authorized project structures its internal code, enforces engineering best practices and (when `Refined`) produces pre-dev tactical specifications **before** writing production code in `03 Execution`. Keep the phase proportional: full decisions for greenfield/new architectures; fast-pass inheritance for established repositories.

## 02.1 Determine design depth per project

Evaluate each in-scope project from verified `01 Analysis` evidence (stack, slice type, complexity and existing `docs/adr/ARCHITECTURE.md`):

| Project condition | Depth | Required action |
| --- | --- | --- |
| Existing repo with valid `docs/adr/ARCHITECTURE.md` and no architectural change requested | **Fast-pass (Inherit)** | Verify existing architectural style, folder conventions, layer boundaries and test policy; record a concise `Inherited` summary without re-interviewing. |
| Greenfield / empty checkout, undocumented repo (missing `docs/adr/ARCHITECTURE.md`), new service/frontend app, or explicit architecture migration | **Full Code Design** | Run `02.2` and `02.3` interactively (one decision at a time) using [code design decisions](../templates/code-design.md). |
| Pure `infra/platform` slice | **Infra layout check** | Confirm IaC/manifest module structure, environment layering and naming conventions (inherit existing repo layout or settle greenfield layout); skip application code patterns and `scope-refinement`. |

**Conditional Data & API check (applies to both Fast-pass and Full Code Design):** When an `app` slice creates or modifies persistent storage schemas (tables/collections/migrations) or service APIs/DTOs, run [Dimension 4](#dimension-4--data-schema--api-contract-conditional) and persist conditional `docs/adr/DATABASE.md` and/or `docs/adr/API-DESIGN.md` in `02.3` — even when internal code architecture is `Inherited`. Skip Dimension 4 for pure refactors, scripts, or UI-only changes with no persistence or API contract change.

## 02.2 Decide internal architecture & code practices (when Full Code Design)

Engage the `software-architect` perspective. Present **2–3 proportional options** with concrete trade-offs and a grounded recommendation tailored to scope complexity and known roadmap waves — **NEVER** force heavy patterns (e.g., full Tactical DDD) on a simple CRUD, and **NEVER** skip internal architecture on a greenfield project. Ask one decision-changing question at a time and STOP for operator choice.

### Dimension 1 — Architectural style & layer boundaries

Select per project type (`backend`, `frontend` or `other`):

| Project type | Candidate architectural styles (choose proportionally) | Key boundary decisions |
| --- | --- | --- |
| **Backend / API / Worker** | **Simple Layered** (Router/Controller → Service → Repository), **Modular Monolith / Vertical Slice**, **Hexagonal (Ports & Adapters)**, **Clean Architecture**, **Onion Architecture**, **Tactical DDD** | Dependency direction (inward vs. strict layering), domain vs. persistence model separation, inbound/outbound adapter boundaries, composition root / DI strategy. |
| **Frontend / Web / Mobile UI** | **Feature-Based / Modular**, **Feature-Sliced Design (FSD)**, **Clean Frontend** (UI → Application/Hooks → Infrastructure/API), **Atomic Design + Smart/Dumb Containers** | Public module exports, server-state vs. client/UI-state vs. URL-state ownership, API client / Anti-Corruption Layer (ACL) boundary, routing & guard separation. |

### Dimension 2 — Folder structure & module organization

Propose a concrete target directory tree annotated with folder responsibilities and allowed import rules (which layer/feature may import which, and what is explicitly `PROHIBITED`). Keep the tree minimal and idiomatic for the locked stack from `01 Analysis`.

### Dimension 3 — Engineering best practices & code standards

Confirm a concise baseline covering only applicable cross-cutting rules:

- **Backend:** Dependency injection pattern, DTO vs. domain/entity validation boundaries, structured error handling & HTTP/protocol status mapping, persistence/transaction & repository conventions, structured logging/observability hooks, formatter/linter/type-checker commands, and test pyramid (unit vs. integration vs. contract) with naming conventions.
- **Frontend:** Validation schemas & normalized API error mapping, standard UI states (`loading`, `empty`, `error`, `disabled`), design-system/token & accessibility (`a11y`) baseline, responsive breakpoints, formatter/linter/type-checker commands, and test split (unit vs. component vs. E2E).

### Dimension 4 — Data Schema & API Contract *(conditional)*

Run **only** when the slice creates or modifies persistent storage schemas or service API contracts (skip for refactors or UI-only work without contract changes):

- **Inherit canonical Business Memory first:** Reuse applicable `04-architecture/domain-model/` entities (canonical field names, logical types/formats, enums, PII/LGPD, owners) and `04-architecture/contracts/{apis,events,data}/` exchange contracts when present. Never contradict approved canonical definitions without an explicit decision.
- **Database physical dictionary *(when touching persistence)*:** Settle affected tables/collections, physical DBMS column types, nullability/defaults, PK/FK/indexes/constraints, and migration/retention rules per [DATA-API-RULES.md](../../project-memory/references/DATA-API-RULES.md#template-docsadrdatabasemd).
- **API contract baseline *(when exposing or changing service APIs)*:** Settle affected endpoints/RPCs, request/response schemas, status/error codes, auth/idempotency, pagination, and versioning conventions per [DATA-API-RULES.md](../../project-memory/references/DATA-API-RULES.md#template-docsadrapi-designmd).

## 02.3 Persist planned project architecture baseline

Before path selection (`02.4`) or `03 Execution`, lock approved code-level decisions in each project's canonical technical memory — **NEVER** create a second architecture store:

- **With operator approval and write authority:** Invoke [`project-memory`](../../project-memory/SKILL.md) to create or update `docs/adr/ARCHITECTURE.md` (covering `OVERVIEW`, `FOLDER STRUCTURE`, `LAYERS`, `MODULES`, `PATTERNS` with `REQUIRED`/`PROHIBITED` rules, and `INTEGRATIONS`) and `docs/adr/TESTS.md` (test strategy, planned commands, naming and coverage rules), plus conditional `docs/adr/DATABASE.md` and/or `docs/adr/API-DESIGN.md` when [Dimension 4](#dimension-4--data-schema--api-contract-conditional) ran (linking verified `04-architecture/` IDs via `business_refs`), explicitly marking unbuilt items **`planned`** (to be reconciled to `observed` in `03 Execution` after TDD).
- **Read-only or persistence unauthorized:** Record the approved architectural style, folder tree, layer rules, code practices, and any conditional data/API dictionary delta in the `02 Design` phase record / handback and flag `project-memory` persistence `pending`.

## 02.4 Select delivery path (`Refined` vs. `Direct`)

For `app` slices, now that macro boundaries (`01 Analysis`) AND internal code architecture + test strategy (`02.1`–`02.3`) are settled, apply [Refinement and delivery path decision](selection.md) to compare `Refined` vs. `Direct` and obtain the operator's explicit choice. For pure `infra/platform` slices, skip `Refined`/`Direct` comparison and assign `developer-devops`.

## 02.5 Tactical specification (`Refined` `app` slices only)

```text
IF selected path == Refined AND slice == app:
    1. Run `scope-refinement` in interactive mode for the `app` projects of this slice only (never `infra/platform`).
    2. When `01 Analysis` Technical Discovery / `ARCHITECTURE.md` already covers macro context, request `003`/`004` only (skip Phases 1–2) plus applicable `frontend-ux-traceability.md`.
    3. Pass the resolved Technical Discovery summary, the approved `02.2`/`02.3` `docs/adr/ARCHITECTURE.md` (planned or inherited) plus any conditional `docs/adr/DATABASE.md` and `docs/adr/API-DESIGN.md`, and any `business-memory` context (`vision_guardrails`, `upstream_rules`, `04-architecture/{domain-model,contracts/}`, `ux_baseline`, `change:<id>`, `pbb:<id>:PBIxx`). Do NOT re-ask settled macro, code-architecture, or data/API dictionary decisions.
    4. Save specs under `<stateRoot>/docs/specs/${domain}/` (never inside Business Memory). Reuse a matching verified set on resume.
    5. Verify `003`/`004` (and UX traceability when frontend is in scope) against boundary contracts, agreed internal layers/patterns and acceptance criteria. Hold advancement if a required spec artifact or decision is missing or conflicted.
ELSE (Direct fast-path OR infra/platform slice):
    Skip `scope-refinement` explicitly (`Tactical spec: skipped — Direct fast-path` or `infra/platform slice`).
```

## Design Exit Gate & closeout

Before closing `02 Design` and advancing to `03 Execution`:

- [ ] Every in-scope project has a resolved internal architecture (`Inherited` from valid `docs/adr/ARCHITECTURE.md`, or approved via `02.2` and persisted as `planned` in `docs/adr/ARCHITECTURE.md` + `docs/adr/TESTS.md` or explicitly marked `pending`).
- [ ] Folder structure, dependency direction rules and applicable coding/testing best practices are explicit.
- [ ] When persistence or service API changes apply: [Dimension 4](#dimension-4--data-schema--api-contract-conditional) settled the physical data dictionary and/or API contract baseline (aligned with canonical `04-architecture/` when linked) and persisted `planned` `docs/adr/DATABASE.md` / `docs/adr/API-DESIGN.md` (or marked `pending`); otherwise explicitly skipped.
- [ ] Delivery path choice is recorded and authorized by the operator (`Refined`, `Direct`, or `infra/platform`) per [selection](selection.md#024b-obtain-and-preserve-the-choice).
- [ ] For `Refined` `app` slices: `003`/`004` (and applicable `frontend-ux-traceability.md`) are generated, verified against `ARCHITECTURE.md` and boundary contracts, and free of unresolved conflicts.
- [ ] **Fast-pass shortcut (brownfield + `Direct`):** When every project is `Inherited` with no architectural, persistence, or API contract change requiring design decisions and the operator selects `Direct`, combine the one-line inherited baseline confirmation, path confirmation and transition prompt to `03 Execution` cleanly without extra design ceremony.
- [ ] Otherwise apply [Transversal Phase Closeout](closeout.md) for **`02 Design`** (persist phase record, run automatic `phase-summary` sync, and ask whether to start [03 Execution](execution.md) now or pause for handoff).
