# Rules for docs/adr/ARCHITECTURE.md

Defines the analysis framework and strict rules for generating and maintaining `docs/adr/ARCHITECTURE.md`.

## DOCUMENT CATALOG

Paths are relative to `docs/adr/`. The two required documents form the architecture and testing baseline. Keep each ADR focused on one technical responsibility and grounded in project evidence.

ALLOWED: Within an authorized documentation update, create a suggested ADR without a separate request when you identify a new, evidence-backed rule or decision that needs a dedicated document. Update the existing document if it already owns the topic. Suggested ADRs may also be created on request or when decomposing `ARCHITECTURE.md` under the size rules below.

| Document | Status | Purpose |
|---|---|---|
| `ARCHITECTURE.md` | Required | Records the system structure, layer responsibilities, design patterns, and integrations. |
| `TESTS.md` | Required | Records the test strategy, configured test commands, and applicable coverage rules. |
| `OBSERVABILITY.md` | Suggested | Records logging, metrics, tracing, and alerting decisions. |
| `SECURITY.md` | Suggested | Records trust boundaries, access controls, and how sensitive data and secrets are handled. |
| `DATABASE.md` | Suggested | Records data ownership, physical data dictionary (tables/fields/constraints), persistence decisions, and migration rules. |
| `API-DESIGN.md` | Suggested | Records API contracts, endpoints/DTOs, versioning, compatibility, and error conventions. |
| `DEPLOYMENT.md` | Suggested | Records deployment environments, release controls, and rollback procedures. |
| `RESILIENCE.md` | Suggested | Records how the system handles failures, including timeouts, retries, and recovery. |

Use [TESTS-RULES.md](TESTS-RULES.md) for `TESTS.md`, [DATA-API-RULES.md](DATA-API-RULES.md) for `DATABASE.md` and `API-DESIGN.md`, and the [standard document template](DOCUMENT-TEMPLATE.md) for other complementary ADRs.

---

## EXPECTED OUTPUT

PROHIBITED: Add a feature graph or `graph.knowledge` to this ADR. Record decisions and evidence in prose; feature documents own ontology records.

| Field | Value |
|---|---|
| Target file | `docs/adr/ARCHITECTURE.md` |
| Max size | 20,000 characters for the whole file. See [TOTAL CONTEXT BUDGET](../SKILL.md#total-context-budget). |
| Content style | Compact, dense, and objective — no lengthy narrative explanations or verbose prose |
| Agent action | Read the repository, apply the PRE-GENERATION ANALYSIS below, then create or update affected sections of the file using the MANDATORY TEMPLATE exactly as specified |

---

## SIZE LIMIT & DECOMPOSITION RULES

- REQUIRED: Apply the 20,000-character whole-file limit in [TOTAL CONTEXT BUDGET](../SKILL.md#total-context-budget).
- REQUIRED: Text must be compact, objective, and dense. PROHIBITED: Long theoretical explanations, conversational filler, or verbose historical context.
- When `docs/adr/ARCHITECTURE.md` approaches or reaches the 20,000-character limit, apply one or both of the following pathways:
  1. **Text Compacting:** Condense prose into concise bullet points, replace narrative with compact tables, and remove redundant explanations while preserving strict technical constraints.
  2. **Decomposition into Complementary ADRs (`docs/adr/`):** Split deep or specialized architectural domains into separate complementary ADR documents inside `docs/adr/` (e.g., `docs/adr/SECURITY.md`, `docs/adr/OBSERVABILITY.md`, `docs/adr/TELEMETRY.md`, `docs/adr/DATABASE.md`, `docs/adr/API-DESIGN.md`).
     - REQUIRED: Each complementary ADR must meet the 20,000-character whole-file limit and follow `./DOCUMENT-TEMPLATE.md`.
     - REQUIRED: Retain only a high-level summary or reference row in `docs/adr/ARCHITECTURE.md` and register the edge in frontmatter (`edges: [{relation: references, target: "adr:<slug>"}]`) and `## REFERENCES`.

---

## PRE-GENERATION ANALYSIS

<preconditions>

REQUIRED: Complete all three analyses by inspecting the repository before writing a single line of the document. Each analysis maps directly to a template section.

| Analysis item | Where to look | Feeds template section |
|---|---|---|
| Structure | Application root directory (e.g., `src/`, `app/`), organization by feature vs layer, global configs | `## FOLDER STRUCTURE` |
| Patterns | Class/function definitions, naming conventions, DI, error handling, REQUIRED/FORBIDDEN constraints | `## LAYERS` and `## PATTERNS` |
| Integrations | Registration logic (routes, services), external calls (DBs, APIs) | `## INTEGRATIONS` |

</preconditions>

---

## MANDATORY TEMPLATE

REQUIRED: Use the structure below when creating; preserve unaffected content when updating `docs/adr/ARCHITECTURE.md`. UPPERCASE section titles are mandatory and must not be renamed or removed.

<output_template target="docs/adr/ARCHITECTURE.md">

````markdown
---
doc_type: adr
domain: architecture
stack: [list of main technologies]
node_id: "adr:architecture"
tags: [architecture, design-patterns, folder-structure]
edges:
  - relation: references
    target: "adr:tests"
updated: YYYY-MM-DD
---
# Project Architecture

## OVERVIEW
[Maximum 3 lines. State the main architectural pattern (e.g., Clean Architecture, Hexagonal, MVC), primary languages/frameworks, and the general data flow.]

## FOLDER STRUCTURE
[Directory tree from Structure Analysis. Show the most important structural folders. Use aligned comments to explain the purpose of each. Do not list every file — focus on the root structure of features/domains.]
```
[project_root]/
├── [config_folder]/              # [Purpose, e.g., Environment configuration]
├── [features_folder]/            # [Purpose, e.g., Business domain modules]
│   └── [domain_example]/
│       ├── [layer_1]/            # [Layer responsibility within this domain]
│       └── [layer_2]/            # [Layer responsibility within this domain]
└── [shared_folder]/              # [Purpose, e.g., Generic utils and helpers]
```

## LAYERS
[List main architectural layers and their strict responsibilities.]
- **[Layer 1]**: [Responsibility and constraints of this layer]
- **[Layer 2]**: [Responsibility and constraints of this layer]

## MODULES
| Module | Responsibility | Location |
|--------|-----------------|-------------|
| [Name] | [What it does]  | `[path]/`   |

## PATTERNS
[Code rules from Pattern Recognition. Use REQUIRED and FORBIDDEN prefixes.]

```[language]
# REQUIRED: [Pattern name — e.g., Constructor dependency injection]
[Code example demonstrating the correct pattern]

# PROHIBITED: [Anti-pattern name — e.g., Global state usage]
[Code example demonstrating what NOT to do]
```

## INTEGRATIONS
| External Service / Component | Purpose | Connection / Authentication Method |
|------------------------------|---------|-------------------------------------|
| [Name]                       | [Use]   | [How it connects]                   |

<!-- DOCUMENT MAP: omitted — this baseline ADR has exactly 1 edge. The ## REFERENCES section below carries the relation. Add a DOCUMENT MAP only when it explains relationships beyond existing references. -->

## REFERENCES

- [**TESTS.md**](./TESTS.md): Testing strategies and commands.
````

</output_template>

---

## LLM OPTIMIZATION RULES (MANDATORY)

- REQUIRED: Use tables for `## MODULES` and `## INTEGRATIONS` — never prose paragraphs for relational data.
- REQUIRED: Annotate every directory in `## FOLDER STRUCTURE` with a `#` comment explaining where new files of each type should be created.
