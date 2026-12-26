# Domain memory document contract

The domain root is a dedicated business-memory repository, never a software project's `docs/` folder. Use Markdown for canonical records, JSON for derived indexes, and Git for history. Create only warranted paths; never require empty optional documents or folders. Preserve existing owners, names, and IDs whenever possible.

## Layout and ownership

The [initiative memory protocol](INITIATIVE-MEMORY.md) owns immutable JSON attachments under `00-project-status/initiatives/<change-id>/`. The owning change's fingerprint covers its verified head. Attachments carry no standalone metadata or lifecycle.

```text
ecommerce/
├── AGENTS.md
├── README.md
├── .digest.md
├── .graph.json
├── 00-project-status/
│   ├── overview.md
│   ├── roadmap.md
│   ├── dependencies.md
│   ├── risks.md
│   ├── pbb/<change-id>/<pbb-id>/
│   ├── architecture/<change-id>/
│   ├── testing/<change-id>/
│   ├── changes/
│   │   └── archived/
│   └── projects/
├── 01-business/
│   ├── strategy/
│   ├── requirements/
│   ├── glossary/
│   ├── capabilities/
│   ├── rules/
│   ├── policies/
│   └── governance/
├── 02-processes/
│   ├── order/
│   │   └── .graph.json
│   ├── payment/
│   │   └── .graph.json
│   └── billing/
├── 03-product/
│   ├── product-briefs/
│   ├── requirements/
│   ├── user-journeys/
│   ├── testing/
│   └── design/
│       ├── DESIGN.md
│       ├── EXPERIENCE.md
│       ├── wireframes/
│       ├── mockups/
│       ├── prototypes/
│       └── design-system/
├── 04-architecture/
│   ├── domain-model/
│   ├── bounded-contexts/
│   ├── system-landscape/
│   ├── decisions/
│   └── contracts/
│       ├── apis/
│       ├── events/
│       └── data/
├── 05-knowledge/
│   ├── patterns/
│   ├── best-practices/
│   ├── lessons-learned/
│   └── known-limitations/
└── 06-troubleshooting/
```

| Area | Owns | Excludes |
| --- | --- | --- |
| 00 | Development changes, roadmap, project status, risks, dependencies | Runtime task ledger, execution logs, code |
| 01 | Business intent, strategy, business outcomes, concepts, policies, invariants, authority | Technical implementation and UI specifications |
| 02 | Business activities, handoffs, flows, lifecycle, process responsibilities | Service internals |
| 03 | Personas, product requirements, journeys, user experience, shared design decisions, relevant assets | Unapproved prototypes described as final design |
| 04 | Strategic architecture, domain model, bounded contexts, inter-system landscape, shared contracts | Service-specific tactical model and code routing |
| 05 | Durable domain-relevant patterns, lessons, known limitations | Unverified generated guidance |
| 06 | Optional reusable Business Memory diagnostics | Canonical domain records, execution state and raw incident logs |

### Business Memory diagnostics

Use `<business-repository>/06-troubleshooting/` for [troubleshooting](../../troubleshooting/SKILL.md) invoked by Business Memory, including nested calls. Create it on first qualifying publication only. Cases use the diagnostic template without a `memory` block. Retrieve them by path or targeted symptom search outside the domain indexes. Cite paths in canonical prose only. Consolidate verified durable domain knowledge through its existing owner in areas `01`–`05`.

### Area-specific ownership rules

- **Capabilities (`01-business/capabilities/<capability>.md`):** Keep each capability's normative definition and living evolution in place across planned, in-progress, and operational slices; separate operational slices from in-progress and pending slices and link active/archived `change:*` records, rules (`01`), flows (`02`), UX baselines (`03`), and shared contracts (`04`). Evidence actual delivery progress via `00-project-status/` and linked project memory.
- **Vision & guardrails (`01-business/strategy/`):** Pair product vision (e.g., `vision.md`) with an explicit Lean Inception **`Is / Is Not / Does / Does Not`** boundary matrix so recurring discovery preserves scope guardrails.
- **Business Design backlog packages:** Persist an imported PBB package under `00-project-status/pbb/<change-id>/<pbb-id>/` relative to the business root. Import through the [working package procedure](CONSOLIDATION-RULES.md#import-a-working-package). Keep `PBB.md`, companions, and their supporting evidence in the same package with stable IDs. These documents are attachments without a `memory` fence. Inherit the owning change lifecycle. Keep paths stable and read-only during archival. Reopen the change before revising its package. Preserve prior pinned locators in change history. Reserve `03-product/design/backlogs/` for historical reads and migration. They preserve initiative decisions, hypotheses and open questions with their original authority. Promote durable knowledge only under the [consolidation rules](CONSOLIDATION-RULES.md).
  - Link the package entry from its owning change via `Artifact`. Keep UI prototypes in the change-owned prototype directory below and link them from the package. Resolve both types of attachment relative to the business root, or at their pinned business-memory revision.
  - **PROHIBITED:** Create dedicated upstream state folders or files (`docs/upstream/`, `workspaces/upstream/`, `UPSTREAM-STATE.json`, `UPSTREAM.md`, `MVP-CANVAS.md`) in any repository.
- **Change architecture attachments (`00-project-status/architecture/<change-id>/`):** Store initiative-scoped macro architecture working documents (`ARCHITECTURE.md` and optional supporting diagrams) as attachments **without** a top-level `memory` JSON block so they stay out of `.graph.json` and never pollute live `04-architecture/`. Only `business-memory` creates, updates, consolidates, or retires these attachments on behalf of downstream technical discovery. Inherit the owning change lifecycle; keep paths stable and read-only during archival after promoting durable knowledge into `04-architecture/` (and project-local `docs/adr/` via `project-memory`).
- **Canonical domain model (`04-architecture/domain-model/`):** Store shared logical entities and canonical attributes as canonical records (`type: "domain-model"`, `id: "domain-model:<slug>"`, scoped via `scopes: ["<scope>"]` or explicit cross-scope `routing` — never a monolithic `scopes: []` dump). In `## KNOWLEDGE`, use a compact dictionary table (`Entity.Attribute | Logical Type & Format | Required | Domain / Enum / Invariant | PII / LGPD | Owner (project:*) | Retention`) plus numbered atomic obligations (`R1…`) as needed. Keep physical DBMS DDL, indexes, and service-local ORM details in owning services' `project-memory` (`docs/adr/DATABASE.md`). Split by aggregate or scope under `04-architecture/domain-model/<scope>/` before nearing `20,000` LF chars.
- **Shared exchange contracts (`04-architecture/contracts/{apis,events,data}/`):** Store cross-project API, async event, and data-exchange contracts as canonical records (`type: "contract"`, `id: "contract:<slug>"`, scoped via `scopes` / `routing`; eligible for ontology relations `exposes`, `constrained_by`, `depends_on`, `governed_by` per [ontology rules](ONTOLOGY-RULES.md)). Reference `domain-model:*` IDs for shared field semantics instead of duplicating attribute dictionaries; record operations/topics, payloads, versioning, idempotency, compatibility, and error conventions. Keep service-internal endpoints and local DTOs in `project-memory` (`docs/adr/API-DESIGN.md`).
- **Living product test scenarios (`03-product/testing/<scope>.md`):** Store validated, durable acceptance and regression scenarios as canonical records (`memory` JSON block, `scopes: ["<scope>"]`, `## PURPOSE` / `## KNOWLEDGE` / `## EVIDENCE`) — automatically indexed by the existing Scope Graph. These scenarios **never** archive with a `change`; they evolve *in place* (`Active` / `Superseded`) as product behavior changes. Never store raw logs, HTTP dumps, credentials or binary screenshots here.
- **Change testing attachments (`00-project-status/testing/<change-id>/`):** Store initiative-scoped runtime QA plans and concise results (`TEST-PLAN.md`) as attachments **without** a top-level `memory` JSON block so they stay out of `.graph.json`. Only `business-memory` creates, updates or retires these attachments on behalf of downstream `04 Testing`. Never store raw logs, HTTP dumps, credentials or binary screenshots here — record concise status and portable evidence summaries/locators only. Inherit the owning change lifecycle; keep paths stable and read-only after archival.
- **UX baselines & change prototypes (`03-product/design/`):** Promote reusable UI design and validated `read-ui-prototype` screen/interaction specs to `DESIGN.md`, `EXPERIENCE.md`, and attachments only when authority, visual fidelity (`low`, `medium`, `high`), behavior level (`static`, `scripted`, `functional`), provisional elements, and intentional omissions are explicit. Keep `DESIGN.md` and `EXPERIENCE.md` as lean cross-product hubs (`scopes: []`); when either nears the `20,000` LF char limit or holds scope-specific UX rules, split into `03-product/design/DESIGN-<scope>.md` / `03-product/design/EXPERIENCE-<scope>.md` (`<scope>` in `lowercase-kebab-case`, `scopes: ["<scope>"]`, linked from the hub) — restrict this `UPPERCASE-<scope>.md` naming to the `DESIGN` / `EXPERIENCE` hubs only, while keeping cross-scope tokens/components/patterns in canonical records under `03-product/design/design-system/` (with a top-level `memory` JSON block and explicit `routing`). If a single `DESIGN-<scope>.md` or `EXPERIENCE-<scope>.md` nears `20,000` LF chars, split further under `03-product/design/<scope>/`. Initiative-scoped prototypes persisted by `run-upstream` live under `03-product/design/prototypes/<change-id>/<slug>/` as attachments without a top-level `memory` JSON fence (so they stay out of `.graph.json`), linked from the owning `change:<id>` record via `.../README.md` with explicit non-production status, `fidelity`, `behavior`, and `review_status`. Prototype retention `lifecycle` (`active` | `retained` | `archived`) is orthogonal to `review_status`; Git stores archived history (never create `prototypes/archived/`), and archival/removal rules live in [STATE-RULES](STATE-RULES.md#prototype-archival-gate-and-removal-triggers). Keep attachments next to their owning Markdown, link them there, and never treat attachments as independent authority.
- **On-demand subdirectories & scaling:** The layout tree above is the canonical top-level reference, not a rigid depth limit.
  - Create subdirectories on demand under `01`–`05` (and `00-project-status/projects/`) to accommodate growing complexity or split records approaching `20,000` LF chars. Use `lowercase-kebab-case`, group by domain/responsibility (never by date, sprint, or person), and never pre-create empty folders.
  - Identity and routing come from `memory.id` and `memory.scopes`, not directory paths; when moving a record into a subfolder, keep its `id` unchanged, update relative Markdown links, and run `memory_graph.py --write --check`. Scope Graphs stay at `02-processes/<scope>/.graph.json` even when `<scope>/` contains nested subfolders.
  - **Fixed-path exceptions:** `00-project-status/changes/` allows only `changes/<id>.md` and `changes/archived/<id>.md`; `00-project-status/overview.md` stays at the status root; `01-business/{strategy,glossary}/**` always enforce `scopes: []`; `03-product/design/prototypes/**` locators must end in `/README.md` for `initiative_graph.py`; and folders named `upstream` are prohibited anywhere under `00`–`05`.
  - **Design subfolder rule:** Any `.md` file placed in a new `03-product/design/<subfolder>/` outside `{wireframes,mockups,prototypes,design-system,backlogs}` is treated as a canonical record and requires a top-level `memory` JSON block plus required H2 sections. Keep non-canonical attachments (without `memory` JSON) exclusively inside those asset directories.
- **Root orientation (`setup`):** The canonical structure consists of `AGENTS.md`, `README.md`, `.digest.md`, the domain-wide canonical record `00-project-status/overview.md`, and derived indexes. Create other domain paths only as grounded knowledge requires them. Use the [digest contract](INDEX-RULES.md#retrieval-and-digest) and the separate [local user cache protocol](INDEX-RULES.md#local-user-cache). `AGENTS.md` explains retrieval, canonical ownership, evidence, and authorized writes. `README.md` explains the domain and six area responsibilities. Never create placeholders except explicitly marked material unknowns.

## Canonical record format (v1)

- **REQUIRED:** Every Markdown file under areas `00`–`05` is canonical and contains **exactly one fenced `memory` JSON block directly after the H1**, except attachment Markdown under `00-project-status/pbb/`, `00-project-status/architecture/`, `00-project-status/testing/`, or `03-product/design/{wireframes,mockups,prototypes,design-system,backlogs}/`.
- **PROHIBITED:** Mix YAML frontmatter into canonical domain records (`business-memory` uses fenced `memory` JSON for deterministic stdlib parsing; `project-memory` uses YAML frontmatter).
- **Attachments vs. design canon:** Link an attachment from its canonical owner without a top-level `memory` fence so it stays out of indexes; any file in those subdirectories that declares a `memory` block is canonical and must satisfy the full contract. `DESIGN.md` and `EXPERIENCE.md` remain canonical. Navigation documents directly at the domain root require no metadata.
- **Required H2 sections (`01`–`05`):** `## PURPOSE`, `## KNOWLEDGE`, and `## EVIDENCE` (`## OPEN QUESTIONS` and `## REFERENCES` are optional when inapplicable), including canonical `03-product/design/{DESIGN,EXPERIENCE}.md`. `change` and `project` records under `00-project-status/` follow [state rules](STATE-RULES.md). Keep language consistent with the domain.

Example (illustrative only):

````markdown
# Refund eligibility

```memory
{"id":"rule:payment-refund","type":"rule","scopes":["payment","order"],"tags":["refund"],"edges":[{"target":"capability:payment","relation":"governs"}],"routing":{"payment":{"read":"must"},"order":{"read":"optional","when":"Change affects payment refunds"}}}
```

## PURPOSE
Which business decisions this rule informs.

## KNOWLEDGE
- **R1** `[Effective]`: Refund requests within 7 calendar days of settlement are eligible for automated reversal.
- **R2** `[Pending delivery: change:chg-004]`: Partial refunds must preserve original tax proration and block duplicate reversal IDs.
- **R3** `[Exception]`: Chargeback-locked transactions cannot be refunded through self-service.
- *Prior baseline*: `wave1-rev-101` required manual finance ticket approval for all partial refunds.

## EVIDENCE
- `repo:<repository>@<revision>:<path>#<record-id>` — what this source supports.

## OPEN QUESTIONS
Material gaps only; omit if none.

## REFERENCES
- [Related canonical record](relative/path.md)
````

### Setup procedure

1. For authorized setup run `python scripts/setup_memory.py <business-root> --entry-root <execution-root>` from the skill directory. Use an existing execution root and a verified Business Memory directory directly inside it. NEVER handcraft the initial files. The helper creates missing Markdown, publishes and checks indexes, then initializes `.local-memory.toml` in the execution root with `[business-memory].path` pointing to the Business Memory directory.
2. Read one JSON object. Do NOT output conversational text from the helper.
   - Exit 0: `{"status":"COMPLETED","stage":"cache","created":["<path>"],"indexes":["<path>"],"cache":"created|existing","businessMemoryPath":"<relative-path>","cacheRoot":"<execution-root>","cacheFiles":["<path>"]}`. Arrays may be empty. Apply confirmed preferences via the [actor protocol](INDEX-RULES.md#local-actor-role). Add known domain context to newly created navigation documents when available and revalidate edits via the [CLI](INDEX-RULES.md#cli-reference-scriptsmemory_graphpy).
   - Exit 2: `{"status":"BLOCKED","stage":"dependencies|orientation|indexes|cache","created":["<path>"],"indexes":["<path>"],"reason":"<error>"}`. The optional `cache` field reports initialization if final verification failed. For `dependencies`, report the missing component and restore the matching skill installation before retrying. No root writes have started.
3. On a formatting error introduced by this execution, verify the file is unchanged since the write. Correct only that error under existing authority and retry once before reporting a blocker. For a cache failure retry only the [cache procedure](INDEX-RULES.md#local-user-cache) after correction. Preserve pre-existing or concurrently changed content. Report unresolved errors with the affected path and required action. NEVER prune during setup.

### Canonical metadata schema (`memory` JSON)

| Key | Requirement | Constraints |
| --- | --- | --- |
| `id` | Required | Stable globally unique qualified ID (never reassigned on rename; retain supersession history in text and reconcile inbound refs before removal). |
| `lifecycle` | Optional for canonical knowledge in `01`?`05` | See [knowledge lifecycle](KNOWLEDGE-LIFECYCLE.md). |
| `type` | Required | Lowercase slug. |
| `scopes` | Required | Array of unique lowercase slugs; empty `[]` allowed only for domain-wide records. **Mandatory `scopes: []`** for `00-project-status/{overview,roadmap,dependencies,risks}.md`, `01-business/strategy/*`, and `01-business/glossary/*`; also use `scopes: []` for cross-product `03-product/design/{DESIGN,EXPERIENCE}.md` and cross-cutting governance rules. |
| `tags` | Optional | Unique lowercase slugs. |
| `roles` | Optional | Unique canonical role slugs from [Canonical roles](#canonical-roles-and-lgpd-attribution) (participating profiles, never personal names/emails). |
| `edges` | Optional (Required on `change`) | Objects `{"target":"<canonical-id>","relation":"<lowercase-slug>"}`. Use hyphenated `lowercase-slug` relations (`aligns-with`, `constrained-by`), never `snake_case`. On `type: "change"`, **required non-empty targeting at least one non-status domain record**. |
| `routing` | Optional | Scope-keyed object: `{"<scope>":{"read":"must"}}` or `{"<scope>":{"read":"optional","when":"<nonempty <=300 chars>"}}`. Absent policy defaults to optional with a relevance condition. |
| `knowledge` | Optional (`01`–`05` only) | Business ontology claims per [ontology rules](ONTOLOGY-RULES.md). |

- **PROHIBITED:** Additional undocumented keys in v1 `memory` JSON (change and project fields are specified in [state rules](STATE-RULES.md)).
- **PROHIBITED:** Embed a project's technical graph or ontology; cite project claims through `project_memory` evidence.
- **Routing invariants:** Use `scope` names consistently. A scoped record may route only to its own `scopes`. A domain-wide record (`scopes: []`) may explicitly route to existing scopes. Because `memory_graph.py --retrieve` surfaces **only** strategy and glossary records as mandatory `global_guardrails`, route other domain-wide records (design baselines, governance rules) with `read: must` or `read: optional` to the scopes they govern; unrouted ones appear only in the scope-free catalog.

### Section content contracts

- **`## KNOWLEDGE` (rules, policies, requirements, capabilities):**
  - Write **numbered atomic obligations (`R1`, `R2`, …)** keeping each condition, invariant, prohibition, and exception separate.
  - When an active or reopened change updates an operational rule in place, place **current and incoming target obligations first** (marking incoming clauses `[Pending delivery: change:<id>]`) and move superseded baseline context into a subordinate note below so downstream readers never stop at outdated text.
  - When a clause is backed by a `knowledge` claim, cite the claim ID instead of restating its statement.
- **`## EVIDENCE`:**
  - **REQUIRED:** At least one list item (`- ...`) with a qualified locator (`repo:<repo>@<rev>:<path>#<id>`, `scope:<source>#<section>`, `decision:<id>`, `unpinned:<path>#<id>`, or repository-relative path).
  - Explicitly note mutable, unavailable, or unpinned source limits. Use exact wording for human decisions when material.
  - **PROHIBITED:** Treat model suggestions or repeated summaries as independent confirmation; copy secrets or unnecessary personal data.
- **Budgets and single ownership:** Apply [whole-file write limits](../SKILL.md#whole-file-write-limits) and `WRITING RULES` below to all authored and compacted Markdown. Keep one canonical owner per claim; derived `overview`, `roadmap`, `dependencies`, and `risks` files link to owners instead of acting as independent ledgers.

### Evidence privacy

Before copying content into any draft, phase result, history, attachment, diagnostic or external call, replace secrets and unnecessary personal identifiers with `[redacted]`. Preserve the surrounding decision and qualifications. Mark the omission without repeating the value. Use only the minimum relevant excerpt. If removal changes the meaning or prevents verification, record a gap and request sanitized evidence through the caller. NEVER treat a redacted or ambiguous fragment as proof of authorization.

### Canonical roles and LGPD attribution

Track **functional roles** instead of personal identities so domain memory stays LGPD-compliant while preserving decision and change attribution:

| Category | Canonical role slugs |
| --- | --- |
| Agile & Product | `product-owner`, `product-manager`, `business-analyst`, `domain-expert`, `scrum-master` |
| Design & UX | `ux-designer`, `ui-designer`, `ux-researcher` |
| Engineering & Architecture | `software-architect`, `tech-lead`, `developer`, `backend-developer`, `frontend-developer`, `qa-engineer`, `devops-engineer` |
| Governance & Data | `security-dpo`, `data-specialist` |
| System & Fallback | `ai-agent`, `unknown` |

- **REQUIRED:** Use `roles` (array of unique canonical slugs) in `memory` JSON when mapping which profiles acted on a `project`, `change`, or domain record, and `[<role>]` (or `unknown` when omitted) in `## HISTORY` / `## EVIDENCE` attributions.
- **PROHIBITED:** Store personal names, email addresses, phone numbers, or user IDs in `roles`, `## HISTORY`, or `## EVIDENCE`, or read `git config user.name` / `user.email` as attribution. Resolve an optional default role from the execution root's `.local-memory.toml` when its `[business-memory].path` points to this root; otherwise use `unknown`.

## WRITING RULES

- REQUIRED: Maximize semantic density.
- REQUIRED: State facts directly.
- REQUIRED: Express one assertion per sentence.
- REQUIRED: Use canonical domain terms.
- REQUIRED: Make conditions and exceptions explicit.
- REQUIRED: Preserve evidence and uncertainty.
- REQUIRED: Reference canonical knowledge by ID.
- REQUIRED: Prefer short, descriptive headings.
- PROHIBITED: Introductory and transitional filler.
- PROHIBITED: Redundant explanations.
- PROHIBITED: Duplicate semantic claims.
- PROHIBITED: Remove information solely to reduce tokens.
