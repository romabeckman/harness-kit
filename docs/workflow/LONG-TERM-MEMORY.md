# 🧠 Long-Term Memory: Business & Project Memory

In HarnessKit, **long-term memory** is not a property of the language model—it is an external, versioned, evidence-grounded engineering artifact stored in Git. It exists so any agent or developer can resume work across sessions, products, and repositories with full architectural and domain awareness without re-scanning codebases or repeating past mistakes.

---

## 1. What Long-Term Memory Means for a Project

HarnessKit separates long-term memory into **two complementary repositories of truth**, plus an **experiential learning loop**:

| Memory Layer | Skill | Where It Lives | What It Preserves |
| --- | --- | --- | --- |
| **Upstream Domain Memory** | `business-memory` | Dedicated domain repository (`00`–`05`) | Product vision, `Is / Is Not` boundaries, domain rules, capabilities, business processes, UX baselines, and `change` continuity across multiple services. |
| **Downstream Technical Memory** | `project-memory` | `<service-repo>/docs/` | Architecture ADRs, test conventions, business intent, feature behavior, feature code and test routes, and grounded domain claims. |
| **Experiential Memory** | `project-dreaming` + `dream-evaluator` | `docs/harness-history/learning/` → `docs/feature/*.md` | Delivery lessons turned into falsifiable hypotheses, independently evaluated, and published as validated `## RED guidance`. |

```mermaid
flowchart TD
    subgraph LTM["LONG-TERM MEMORY"]
        BM["Business Memory<br/>(Dedicated Domain Repo 00–05)"]
        PM["Project Memory<br/>(Service Repo docs/)"]
        EXP["Experiential Memory<br/>(Project Dreaming → RED guidance)"]
    end

    BM <-->|"Project Federation"| PM
    EXP -->|"Validated guidance published to feature docs"| PM
    BM -->|"Business context and persisted evidence"| STM["Short-Term Working Memory<br/>(PBB, Scope Refinement, docs/product/)"]
    PM -->|"ADRs, feature routes & RED guidance"| STM
    STM -->|"Verified delivery & consolidated decisions"| LTM
```

> [!IMPORTANT]
> **Strict Separation of Truth:** Never store business-wide domain memory (`00`–`05`) inside a single service's `docs/` folder, and never mirror service code routes or `docs/product/` task tables inside `business-memory`.

---

## 2. Business Memory (`business-memory`) — Upstream Domain Truth

`business-memory` maintains durable business and product knowledge across initiatives and services.

### Repository Layout (`00`–`05`)

```text
domain-memory/
├── AGENTS.md                       # Agent retrieval, ownership, and write rules
├── README.md                       # Human orientation and area responsibilities
├── .digest.md                      # Compact orientation (<= 5,000 LF chars, < 60 lines)
├── .graph.json                     # Macro graph (derived — never hand-edit)
├── .local-memory.toml              # Gitignored user cache with optional checkout mappings and role
├── 00-project-status/              # Overview, roadmap, dependencies, risks, projects/, changes/
├── 01-business/                    # Strategy (vision, Is/Is Not), glossary, capabilities, rules, policies
├── 02-processes/<scope>/           # Business flows and Scope Graph
├── 03-product/                     # Briefs, user journeys, DESIGN.md, EXPERIENCE.md, prototypes/
├── 04-architecture/                # Canonical domain model (entities/attributes/PII), bounded contexts, shared exchange contracts ({apis,events,data})
└── 05-knowledge/                   # Durable patterns, best practices, lessons, known limitations
```

### Canonical Record Format & Authority

- **Format:** Every canonical file under `00`–`05` places a single **fenced `memory` JSON block** immediately after the H1 heading (never YAML frontmatter), followed by `## PURPOSE`, `## KNOWLEDGE`, and `## EVIDENCE` (or `change` sections for `00-project-status/changes/`).
- **Authority Separation:** Distinguishes `hypothesis`, `proposal`, `human-validated decision`, and `effective operational behavior`. Prototypes mirrored to `03-product/design/prototypes/<change-id>/<slug>/` omit the `memory` fence so they stay as linked attachments out of `.graph.json`.
- **Whole-File Budgets:** Canonical records `<= 20,000` LF chars; `.digest.md <= 5,000` LF chars and `< 60` lines.

### Change Continuity & Archival Gate

Each initiative maps to `00-project-status/changes/<change-id>.md`, which also stores `run-upstream` progress in `## UPSTREAM CHECKPOINT`:

```text
proposed → discovery → ready_for_refinement → refining → ready_for_implementation → in_development → validated → delivered
```

- **Continuity buckets.** The Scope Graph includes `pending`, `in_progress`, and `archived`. The Initiative Graph in `00-project-status/.graph.json` links pending and in-progress changes to their documents and persisted prototypes.
- **Archival Gate:** A `delivered` or `cancelled` change moves to `changes/archived/` only when `blocked: false`, all durable knowledge is promoted to `01`–`05`, and no split pending work remains inside it.
- **Reopening:** Revisiting an operational capability reopens the archived change (preserving its ID and history) rather than creating fragmented duplicates.

### Reading a scope over time

The retrieval plan assigns **Hot**, **Warm**, or **Cold** to each record for that query. This is a logical reading priority derived from the existing records and relationships. It does not add directories, persisted fields, or another source of truth. Temperature guides what to read and does not change a record's authority or lifecycle.

| Temperature | Typical records | How to use them |
| --- | --- | --- |
| **Hot** | Strategy and glossary guardrails, records marked `read: must`, the selected initiative, its direct domain targets, and active initiatives with a shared target or explicit relation | Read the canonical record in full. Reconcile its evidence and conflicts before changing shared knowledge. |
| **Warm** | Other records in the scope, optional routes, one-hop neighbors, projects, and initiatives that only share a scope | Start with the returned summary or metadata. Open a record when its route condition applies or its evidence is needed for the current decision. |
| **Cold** | Archived initiatives | Keep out of routine context. Retrieve when investigating history, reopening work, or resolving a material historical dependency. |

The same initiative can change temperature with the query. A scope lookup returns active initiative summaries as Warm so the participant can choose the relevant work. Resuming one with `--change` makes the selected initiative Hot. An active peer that shares its target record or has an explicit relationship is also Hot. Peers that only share the scope remain Warm.

Archived initiatives are omitted from the default `changes.archived` list. The response still includes `archived_total` for the scope. Add `--history` to a scope or change lookup to include archived candidates linked to a required record or the selected initiative's direct targets. Use `--find` or `--impact` when looking for other historical records. Missing Warm context alone does not block progress. Preserve uncertainty and evidence gaps, and never infer that a rule expired only because it is old. See [read temperature](../../skills/business-memory/references/INDEX-RULES.md#read-temperature).

### Operations & `memory_graph.py` CLI

To add history to a retained packet, repeat its scope or change lookup with `--history-only <context_fingerprint>`. A matching context returns just the archive update and identifiers. A missing or stale fingerprint returns the complete packet with history. See [incremental history](../../skills/business-memory/references/INDEX-RULES.md#incremental-history).

| Operation | Access | Purpose |
| --- | --- | --- |
| `setup` | Write | Inventory existing material and initialize `00`–`05` + root orientation. |
| `retrieve` | Read-only | Fetch scoped guardrails, `must_read` docs, active changes, and `project:*` pointers. |
| `consolidate` | Write | Promote approved knowledge to `01`–`05` and auto-archive completed changes. |
| `sync` | Write | Reconcile `DELIVERY PROGRESS` against `run-downstream` and `project-memory` evidence. |
| `archive` | Write | Archive terminal changes passing the gate, or reopen archived changes. |
| `review` | Read-only | Audit structural (`--check`), budget, ontology, and evidence compliance. |

```bash
python scripts/memory_graph.py <domain-root> --retrieve --scope <scope>
python scripts/memory_graph.py <domain-root> --retrieve --change <change-id>
python scripts/memory_graph.py <domain-root> --retrieve --change <change-id> --history
python scripts/memory_graph.py <domain-root> --retrieve --scope <scope> --history
python scripts/memory_graph.py <domain-root> --write --expect <id>=<16-hex-fingerprint>
python scripts/memory_graph.py <domain-root> --check
```

---

## 3. Project Memory (`project-memory`) — Downstream Technical Truth

`project-memory` lives inside each software repository (`docs/`) and acts as the agent's technical brain for architecture, testing, and feature implementation.

### Repository Layout (`docs/`)

| Artifact | Responsibility |
| --- | --- |
| `docs/.digest.md` | Fast executive orientation (`<= 5,000` chars, `< 60` lines) with `ARCHITECTURE`, `TESTS`, `CONSTRAINTS`, `DOCUMENTATION INDEX`, and `ROUTING`. |
| `docs/.graph.json` | Macro document graph (`nodes[]`, `edges[]`, `related_docs`, `related_projects`). |
| `docs/README.md` | Human-readable documentation navigation. |
| `docs/adr/ARCHITECTURE.md` | Mandatory architecture patterns, layers, DI, and constraints (`<= 20,000` chars). |
| `docs/adr/TESTS.md` | Mandatory test frameworks, commands, conventions, and coverage bars. |
| `docs/adr/DATABASE.md`, `docs/adr/API-DESIGN.md` | Conditional service-level physical data dictionary and API contract ADRs (linked to `04-architecture/{domain-model,contracts/}` via `business_refs`). |
| `docs/business/intent.md` | Project-level business intent and supported domain requirements. |
| `docs/feature/*.md` | Feature behavior, contracts, feature routes (exact source and test paths), `## RED guidance`, and evidence-grounded `knowledge` claims. |

### Evidence-Grounded Ontology

Feature documents encode domain entities (`Capability`, `Rule`, `Contract`, `Decision`) as claims with explicit support status so agents never confuse a requirement with verified code:

| Claim Status | Meaning |
| --- | --- |
| `supported` | Inspected evidence supports the assertion within its stated scope. |
| `unresolved` | Necessary evidence is missing. |
| `conflicted` | Available sources disagree. |
| `stale` | Previously recorded knowledge needs reassessment. |

### 6-Stage Maintenance Lifecycle

1. **Select scope** (targeted by default; full audit only on explicit request)
2. **Ground knowledge** against code, tests, and execution results
3. **Update canonical documents** (YAML frontmatter + Markdown)
4. **Consolidate once** (Dream-inspired deduplication and reconciliation without losing uncertainty)
5. **Curate `.digest.md`** (promote cross-cutting invariants; demote feature details to owners)
6. **Validate & synchronize** (`generate_docs_graph.py` + `validate_ontology.py`)

---

## 4. Progressive Disclosure & Graph Routing

Start with the relevant `.digest.md` and follow the route for the task.

- **Business context.** Use `--retrieve --scope <scope>` for the Scope Graph's reading plan. Use `--retrieve --change <id>` for live resumption. The Initiative Graph supports direct lookups from active changes to documents and prototypes, and the reverse.
- **Project context.** Read the Project Memory Graph at `docs/.graph.json`, then open the targeted ADR, business document, or feature document for its source and test paths.
- **Cross-repository context.** Follow Project Federation when implementation evidence or sync requires it. Resolve linked `project:*` records through an authorized checkout or connector. For authorized local setup, `local-memory` can save a bidirectional link. The Business Memory cache maps the `project:*` ID to the checkout. The checkout cache stores its project ID and the path back to Business Memory. These ignored caches supply location hints. Verify the checkout and follow the [cache contract](../../skills/local-memory/references/cache.md) before saving. Downstream Bootstrap resolves the links before deciding handoff eligibility.

---

## 5. Dreaming & Experiential Learning

HarnessKit uses Dreaming to consolidate project knowledge and learn from verified deliveries.

1. **Dream: consolidate project memory.** In stages 4 and 5, `project-memory` reconciles claims and curates `docs/.digest.md`. Request consolidation when source changes invalidate documentation, claims conflict, or a recurring mistake warrants a durable reminder. Provide the project path, affected domain, evidence, and next task. The default budget is one grounding pass and one consolidation pass per selected domain. A no-change result is valid.

   Reconcile duplicate claims and affected references. Preserve evidence, IDs, conditions, unresolved conflicts, and the distinction between requirements, observations, and hypotheses. Promote grounded knowledge useful across tasks into the digest. Keep feature details in their canonical documents.

   Consolidation runs as part of a `project-memory` invocation. It follows the skill's project documentation scope. Report changed paths, digest changes, checks performed, and evidence gaps. Preserve equivalent content and dates, synchronize affected indexes, and distinguish partial evidence coverage from blocked validation.

2. **Project Dreaming.** After a verified TDD delivery (interactive, Autonomous Orchestrator Phase E, or SDK `hrns run --dreaming`), `project-dreaming` reviews requirements, tests, code, and rework attempts to record falsifiable hypotheses in `docs/harness-history/learning/active/<id>.md`. The evaluation process below determines whether a hypothesis becomes durable guidance.

### How `dream-evaluator` Promotes Learning into Long-Term Memory

On explicit operator request in a fresh session (or via `--dreaming` triage), `dream-evaluator` evaluates a pending hypothesis by `kind` using one of four modes:

| Mode | Kind | Evaluation & Long-Term Memory Outcome |
| --- | --- | --- |
| **Mode A** | `red-guidance` | Compares matched baseline vs. variant TDD runs on a distinct task with independent verification. If validated, `project-memory` publishes it into the owning feature's `## RED guidance` section for future TDD runs. |
| **Mode B** | `memory-rule` | Verifies whether an architectural/testing invariant or bug-derived rule is already enforced. Archives codified rules as `codified`, or hands off uncodified rules to `project-memory` (`codify_rule`). |
| **Mode C** | `feature-evolution` | Verifies capability or safeguard gaps (e.g., missing security controls) and saves a structured proposal under `docs/harness-history/learning/proposals/<id>.md` for `run-upstream`, `pbb-design`, or `scope-refinement`. |
| **Mode D** | `qa-scenario` | Verifies runtime/E2E/CLI/browser checks that unit tests miss and promotes a reusable scenario to `docs/harness-history/learning/qa-scenarios/<id>.md` for `qa-orchestrator` (`hrns qa`). |

Refuted, inconclusive, or superseded hypotheses remain recorded in `docs/harness-history/learning/archived/` with their evidence—never polluting canonical ADRs or feature specifications. See [Project Dreaming](PROJECT-DREAMING.md) for the complete workflow and release-review triage.
