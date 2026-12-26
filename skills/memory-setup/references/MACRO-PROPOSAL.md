# Phase 3: Macro Proposal & Review Gate

Present the macro proposal for the target resolved in Phase 1 and inventoried in Phase 2, then evaluate the Review Gate before any content construction. Keep the proposal at the level of paths, responsibilities, and evidence—omit full document drafts and `.graph.json` payloads.

## 1. Proposal Summary Header

Before the tables, state concisely:
- **Target & destination:** `projectRoot` (for `project`) and/or `businessRoot` (for `business` / `both`), plus scope and discovery path (`Initial setup`, `Broad review`, or `Potential reconstruction`).
- **Mapped sources (for `business` / `both`):** Verified `sourceProjects` and `.local-memory.toml` mapping status from Phase 2 (or planned `setup` / links when read-only), plus any supplied business documents and inaccessible-path gaps.
- **Existing documentation baseline:** Coverage summary, discrepancies, and missing topics (when existing docs were found).

## 2. Proposed Document Table

Present one row per document or coherent group:

| Area | Proposed path or group | Responsibility | Create, update, reuse, or reconstruct | Supporting sources |
| --- | --- | --- | --- | --- |

Organize rows by target:

- **For `project`** (paths relative to `<projectRoot>/docs/` — unchanged flow):
  - **Business** — `business/intent.md` and additional justified topics.
  - **Architecture and tests** — `adr/ARCHITECTURE.md`, `adr/TESTS.md`, and specialized ADRs supported by project evidence.
  - **Features** — capabilities covered under `feature/`.
  - **Navigation** — `README.md`, `.digest.md`, and `.graph.json`.
- **For `business`** (paths relative to `<businessRoot>/` — comprehensive grounded population per [BUSINESS-DISCOVERY](BUSINESS-DISCOVERY.md#5-plan-comprehensive-business-memory-population-0005)):
  - **00 Status & Federation** — `00-project-status/overview.md`, `00-project-status/projects/<id>.md` (matching each mapped project in `.local-memory.toml`), plus `dependencies.md` / `risks.md` when evidenced.
  - **01 Business** — `01-business/{strategy,glossary,capabilities,rules,policies}/` (marking `documented` vs. `observed` vs. `hypothesis`).
  - **02 Processes** — `02-processes/<scope>/` flows and derived Scope Graphs.
  - **03 Product** — `03-product/{product-briefs,requirements,user-journeys,design,testing}/` when grounded by evidence.
  - **04 Architecture** — `04-architecture/{system-landscape,bounded-contexts,domain-model,decisions,contracts}/`.
  - **05 Knowledge** — `05-knowledge/{patterns,known-limitations,best-practices}/` when grounded by evidence.
  - **Navigation** — enriched `AGENTS.md`, `README.md`, `.digest.md`, and derived `.graph.json` indexes.
  - Never include fabricated `00-project-status/changes/`, `pbb/` packages, `UPSTREAM CHECKPOINT`, or empty ungrounded placeholders.

## 3. Coverage Matrix & Reconciliation

Directly after the document table:
1. Render the five-column coverage matrix produced in Phase 2 (`PROJECT-DISCOVERY.md` or `BUSINESS-DISCOVERY.md`) as a separate Markdown table.
2. State reconciled counts (mapped, excluded with reason, unassessed vs. total), grouping/split justifications, main reading routes, conflicts, and open gaps.

### Pre-Gate Self-Check

Before presenting the proposal or advancing:
- [ ] Every inventoried path/project/document matches a rendered row across both tables, counts, and summary.
- [ ] Baselines, navigation, epistemic qualifiers (for `business`), and gaps are accounted for.
- [ ] Write boundary holds: for `project`, zero files written; for `business`, only Phase 2 `setup` orientation and `.local-memory.toml` mappings may exist (zero `01`–`05` content written before approval).

## 4. Review Gate (Decide Whether to Build)

Apply the first matching rule:

1. **Read-only or proposal-only** — return the proposal and STOP.
2. **Autonomous** — adopt the proposal as the work plan and advance immediately to Phase 4. Preserve human decisions, keep code-derived Business Memory claims strictly as `observation` or `hypothesis` (never self-approved rules), and record unresolved conflicts. Continue independent work within scope.
3. **Interactive** — end the proposal with one explicit decision prompt (in the user's language) asking to **Approve**, **Revise**, or **Cancel**, then STOP and wait:
   - Include any proposed reconstruction explicitly.
   - For `business`, ask which code-derived business rules/intents should stay `observation`/`hypothesis` vs. be confirmed as approved rules, and highlight any unresolved conflicts or unmapped project gaps.

| User reply | Action |
| --- | --- |
| **Approve** | Advance to Phase 4 for the approved scope. |
| **Revise** | Apply feedback, recheck affected sources and routes, present the revised proposal highlighting changes, and wait again. |
| **Cancel** | STOP without constructing files. |
| **Question / ambiguous** | Clarify directly and keep approval pending. |

Approval covers structure and scope. Verify factual claims independently during construction. If Phase 4 uncovers a material change in scope, ownership, or structure, return to this gate in interactive mode before applying affected writes. Routine corrections within the approved plan proceed without re-gating.
