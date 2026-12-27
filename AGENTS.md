# Prompt Engineering Guidelines for Skills & Agents

This document defines the authoring standards for all **skills** (`skills/*/SKILL.md`) and **agents** (`agents/*.md`) in `harness-kit`. Follow these rules to keep prompts consistent, eliminate duplication, minimize token consumption, and maximize LLM execution precision.

---

## 1. Core Principles

1. **Single Source of Truth (SSOT):** Every rule, schema, checklist, or workflow lives in exactly one canonical file. Reference it by skill name or relative link—never copy-paste it.
2. **Progressive Disclosure:** Keep top-level `SKILL.md` and `agents/*.md` files lean. Move mode-specific procedures, lengthy examples, and detailed schemas into `references/` or `templates/` so the LLM loads them only when triggered.
3. **Precision Over Prose:** Replace narrative paragraphs with imperative verbs, decision tables, branching pseudocode, and explicit input/output contracts.
4. **Strict Separation of Concerns:**
   - **Skills** define *how* a task is executed (workflow, gates, tools, output contract).
   - **Agents** define *who* executes it (role, boundaries, mastered skills, output format).
   - Never embed full skill procedures inside an agent, and never embed agent personas inside a reusable skill.
5. **Deterministic Offloading:** Move state updates, ID generation, file parsing, and validation into `scripts/` instead of spending LLM tokens on mechanical computation.

---

## 2. File Contracts & Structure

### 2.1 Skills (`skills/<skill-name>/SKILL.md`)

- **YAML Frontmatter (Required):**
  - `name`: kebab-case identifier matching the directory name.
  - `description`: 1–3 sentences optimized for skill discovery/routing. State **what** it does, **when** to use it, and **when not** to use it.
- **Recommended Body Sections (in order):**
  1. **Mode / Routing** — Branching logic pointing to `references/*.md` when multiple modes exist (e.g., Interactive vs. Autonomous).
  2. **Preconditions & Context** — Required inputs and selective context-loading order (`docs/.digest.md` → `docs/.graph.json` → targeted files).
  3. **Execution Steps** — Numbered, atomic steps with explicit gates and failure handling.
  4. **Output Contract** — Exact JSON schema or Markdown template (or link to `templates/`).
  5. **Hard Rules** — Concise `ALWAYS` / `NEVER` bullets for non-negotiable constraints.
- **Supporting Folders (load on demand):**
  - `references/` — Mode-specific procedures, domain rules, or deep checklists.
  - `templates/` — Exact output scaffolds.
  - `scripts/` — Deterministic CLI helpers invoked by the skill.

### 2.2 Agents (`agents/<agent-name>.md`)

- **YAML Frontmatter (Required):**
  - `name`: kebab-case identifier matching the filename.
  - `description`: Concise role summary and delegation trigger for orchestrators.
- **Recommended Body Sections (in order):**
  1. **Role Definition** — Who the agent is, its core objective, and its operating boundaries (`Must do` / `Must not do`).
  2. **Execution Modes** — Differences between autonomous and interactive execution (e.g., no pauses in autonomous mode).
  3. **Specialties** — Scoped technical/domain capabilities as a flat bullet list.
  4. **Mastered Skills** — List of owned skills with a one-line trigger for *when* to invoke each. **Do not inline skill steps.**
  5. **Mandatory Checklists / Output Contract** — Role-specific quality gates or structured response format (e.g., JSON verdict).

---

## 3. Anti-Repetition & Consistency Rules

| Relationship | Rule |
| --- | --- |
| **Agent ↔ Skill** | Agents reference skills by name (`tdd-orchestrator`, `scope-refinement`) and state when to use them. Never duplicate a skill's steps or checklists inside `agents/*.md`. |
| **Skill ↔ Skill** | Shared protocols (e.g., `.digest.md`/`.graph.json` routing, TDD Iron Law, escalation rules) belong to one owning skill. Other skills cite the owning skill or reference file instead of restating the rules. |
| **Skill ↔ `references/`** | Never repeat the same instruction in both `SKILL.md` and `references/*.md`. `SKILL.md` routes and enforces invariants; `references/*.md` holds the detailed procedure. |
| **Code/Prompts ↔ `docs/`** | `skills/*/SKILL.md` and `agents/*.md` are the behavioral source of truth. `docs/workflow/` documents usage for humans without duplicating full prompt rules. |

### Canonical Terminology

Use identical names across all skills and agents:
- **Context files:** `docs/.digest.md`, `docs/.graph.json`, `docs/adr/ARCHITECTURE.md`, `docs/adr/TESTS.md`, `docs/business/intent.md`
- **Product & Spec files:** `docs/product/BACKLOG.md`, `docs/product/DEVELOPMENT-STATE.md`, `docs/specs/{domain}/001-*.md`..`004-*.md`, `REWORK-LOG.md`
- **Variables:** `${featureId}`, `${domain}`, `${projectPaths}`, `${scope}`, `${maxReworks}`
- **Product states:** `COMPLETED`, `RETRY`, `BLOCKED`, `FAILED`

---

## 4. Token Economy & LLM Precision Patterns

### 4.1 Writing Rules

- REQUIRED: Write all skills and agents in English.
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

### 4.2 Directives & Structured Formats

- **Modal keywords:** Use `REQUIRED`, `PROHIBITED`, `ALWAYS`, `NEVER`, `STOP`, `HALT`. Avoid vague qualifiers (`"try to"`, `"if possible"`, `"usually"`, `"etc."`).
- **Routing & mappings:** Use Markdown tables.
- **Branching & state transitions:** Use fenced `IF / ELSE` blocks or transition tables.
- **Gates & verification:** Use short checkbox lists (`- [ ] ...`) or numbered steps.

### 4.3 Enforce Selective Context Loading

- Never instruct an agent to "read all files in `docs/`" or "scan the entire codebase."
- Always specify the **fast-path lookup order**:
  1. `docs/.digest.md` (architecture, test commands, constraints)
  2. `docs/.graph.json` (1-hop document and feature routing)
  3. Targeted `must_read` / `optional[]` docs whose condition matches the task
  4. Full ADRs or source files only when digest/graph detail is insufficient
- Explicitly state when missing optional docs must **not** block execution or penalize quality scores.

### 4.4 Lock Down Output Contracts

- When output is consumed by another agent or `run-downstream`, specify the exact JSON schema and add: `Do NOT output conversational text.`
- When output is for humans, specify the exact section headings or artifact path.
- Never leave output format implicit.

### 4.5 Keep XML Tags Clean and Consistent

- XML section tags (e.g., `<role_definition>`, `<execution_mode>`, `<context>`, `<rules>`) are effective for separating prompt sections, especially in agent definitions.
- Use lowercase `snake_case` tag names, avoid redundant nesting, and ensure every opening tag has a matching closing tag.

---

## 5. Pre-Merge Checklist for Skill & Agent Changes

Before adding or modifying any file in `skills/` or `agents/`:

- [ ] **No duplication:** Checked that rules, checklists, and schemas are not copy-pasted from another skill, agent, or reference file.
- [ ] **Lean entrypoint:** Moved verbose examples, mode-specific flows, and templates into `references/` or `templates/`.
- [ ] **Clear boundaries:** Agent files delegate *how* to skills; skill files do not hardcode unrelated agent personas.
- [ ] **Selective reading:** Context instructions use `.digest.md` / `.graph.json` / targeted paths rather than broad scans.
- [ ] **Explicit failure & output paths:** Every branch has a defined fallback, and output format is unambiguous.
- [ ] **Script tests:** Every new or modified skill script is covered by at least one automated test file under `tests/unit/` (in-process) or `tests/functional/` (CLI, filesystem, git, cross-skill, or contract). Add a test file or extend the relevant existing suite. Prefer TDD: write the test first, verify that it fails for the expected reason, then implement the behavior. Run `pytest` before completing the change.
- [ ] **Manifests updated (if adding new):** Registered new skills/agents in `plugin.json`, `gemini-extension.json`, and `GEMINI.md` as needed.
