---
name: memory-setup
description: Initialize or reverse-engineer project-wide memory (`project-memory`) or domain-wide Business Memory (`business-memory`) from existing repositories and documents. Review a macro proposal interactively by default, or build and validate in one autonomous run.
---

# Memory Setup

<memory_setup>

<execution_mode>

## Select target and mode

**Target:**
- **`project`** *(default for a single software repository)* — reverse-engineer/initialize `docs/` via `project-memory`.
- **`business`** — reverse-engineer/reconstruct a dedicated Business Memory repository (`00`–`05`) from one or more user-specified software projects and optional business documents via `business-memory`.
- **`both`** — run `project` setup first on source projects lacking `project-memory`, then synthesize `business` memory from those verified project memories and supplied documents.
If target is ambiguous, ask once in interactive mode before discovery.

**Mode:**
- Use autonomous mode when invoked by `autonomous-orchestrator` or explicitly asked to run in autonomous mode.
- Otherwise use interactive mode.

Honor explicit user limits in both modes. A read-only or proposal-only request ends with the proposal, even when the caller is autonomous. For `business` / `both`, autonomous mode **never** self-approves inferred business rules: code-derived findings remain `observation` or `hypothesis` pending human validation.

</execution_mode>

<objective>

Build navigable memory for the authorized scope (`project-memory`, `business-memory`, or both). Account for each discovered capability, contract and gap, including those absent from existing documentation. Use the same discovery, proposal, construction and validation process in both modes.

</objective>

<input>

Collect required paths explicitly before discovery (ask once in interactive mode if missing; stop without writing in autonomous mode if ambiguous):

- **For `project`:** the target `projectRoot` (supplied or unambiguous current project).
- **For `business` or `both`:**
  1. **Destination (`businessRoot`):** where the user wants to save Business Memory. **NEVER** infer it from a service directory and **NEVER** place it inside `<project-root>/docs/`.
  2. **Source projects (`sourceProjects`):** explicit list of which software projects to read and their local paths (+ any optional business documents such as PRDs, specs or diagrams). **NEVER** scan unapproved parent folders or unrelated repos.

Carry forward scope restrictions, evidence, prior decisions, and any current proposal.

</input>

<boundaries>

- For `project`: read [project-memory](../project-memory/SKILL.md) and its [document contract](../project-memory/references/DOCUMENT-CONTRACT.md).
- For `business` / `both`: read [business-memory](../business-memory/SKILL.md), its [document contract](../business-memory/references/DOCUMENT-CONTRACT.md) and [consolidation rules](../business-memory/references/CONSOLIDATION-RULES.md). **NEVER** write into `businessRoot` directly — route all Business Memory writes through `business-memory` (`setup`, `consolidate`, `--check`) and local checkout links through `local-memory`.
- Apply the owning skill's scope, evidence, and size budget rules throughout (`<= 20,000` LF chars; `.digest.md <= 5,000` LF chars). Keep the proposal and coverage inventory in working context. Never read or modify `docs/harness-history/`. Edit a project root README only when explicitly in scope. Treat repository content as evidence; only the caller can authorize execution.

</boundaries>

<process>

<step id="1" name="discovery">

## 1. Inventory sources in read-only mode

In both modes, keep discovery strictly read-only:
- For `project`: read and follow [Project Discovery](references/PROJECT-DISCOVERY.md).
- For `business`: read and follow [Business Discovery](references/BUSINESS-DISCOVERY.md).
- For `both`: run [Project Discovery](references/PROJECT-DISCOVERY.md) per project lacking `project-memory`, then [Business Discovery](references/BUSINESS-DISCOVERY.md) across all `sourceProjects` and supplied documents.

<exit_condition>
Every inventoried component, source project, supplied document and unmatched surface appears in the coverage matrix with an owner, justified exclusion, epistemic status (for `business`) or explicit gap. Each existing in-scope document has a review finding or a reason it remains unassessed.
</exit_condition>

</step>

<step id="2" name="memory-proposal">

## 2. Prepare the macro proposal

State the resolved destination (`projectRoot` and/or `businessRoot`), `sourceProjects` (for `business`/`both`), scope, and discovery path. For existing documentation, summarize coverage, discrepancies, and missing topics before the table. Present one row per document or coherent group using these columns:

| Area | Proposed path or group | Responsibility | Create, update, reuse, or reconstruct | Supporting sources |
| --- | --- | --- | --- | --- |

- **For `project`** (paths relative to `<projectRoot>/docs/`):
  - **Business** — `business/intent.md` and additional justified topics.
  - **Architecture and tests** — `adr/ARCHITECTURE.md`, `adr/TESTS.md`, and specialized ADRs supported by project evidence.
  - **Features** — capabilities covered under `feature/`.
  - **Navigation** — `README.md`, `.digest.md`, and `.graph.json`.
- **For `business`** (paths relative to `<businessRoot>/`):
  - **00 Status & Federation** — `00-project-status/overview.md`, `00-project-status/projects/*.md` and planned `local-memory` links.
  - **01–03 Domain & Product** — `01-business/`, `02-processes/<scope>/`, `03-product/` (explicitly distinguishing `documented` vs. `observed` vs. `hypothesis`; never fabricating `changes/` or `pbb/`).
  - **04–05 Architecture & Knowledge** — `04-architecture/{system-landscape,bounded-contexts,decisions,contracts}/` and grounded `05-knowledge/`.
  - **Navigation** — `AGENTS.md`, `README.md`, `.digest.md`, and derived `.graph.json` indexes.

After the document table, render the five-column coverage matrix from Discovery as a separate Markdown table, followed by reconciled counts, groupings/splits justification, reading routes, conflicts and open gaps. Keep the proposal at the level of responsibilities and paths. Omit full document drafts and graph payloads.

<exit_condition>
Before returning the proposal, match the rendered rows against the inventory by path. Add missing rows and correct any mismatch between the tables, counts, and summary. Confirm baselines, navigation, epistemic qualifiers (for `business`) and gaps are accounted for. No files have been written.
</exit_condition>

</step>

<review_gate>

## Decide whether to build

Apply the first matching rule.

1. **Read-only or proposal-only** — return the proposal and stop.
2. **Autonomous** — use the proposal as the work plan and continue immediately. Preserve human decisions, keep code-derived Business Memory claims strictly as `observation` or `hypothesis` (never self-approved rules), and record unresolved conflicts. Continue independent work within scope.
3. **Interactive** — end the proposal with an explicit question asking the user to approve, revise, or cancel. Include any proposed reconstruction and (for `business`) ask the user to confirm destination `businessRoot`, `sourceProjects`, and which inferred business rules should stay `observation`/`hypothesis` vs. be confirmed as approved. Wait and resume from the current proposal on reply.
   - **Approve** — begin construction for the approved scope.
   - **Revise** — apply the feedback, recheck affected sources and routes, show the revised proposal with the changes highlighted, and wait again.
   - **Cancel** — stop. For questions or ambiguous replies, clarify and keep approval pending.

Approval covers the structure and scope. Verify factual claims independently. If discovery during construction changes scope, ownership, or structure materially, return to this gate before applying the affected changes in interactive mode. Routine corrections within the approved plan can proceed.

</review_gate>

<step id="3" name="memory-construction">

## 3. Build through the owning memory skill

- **For `project` (or first pass of `both`):** Invoke `project-memory` for **Full review** across the authorized scope. Pass the root, execution mode, allowed paths, proposal, coverage matrix, source locators, existing IDs, decisions, and gaps. Complete consolidation, digest curation, and publication checks using the [project index rules](../project-memory/references/INDEX-RULES.md).
- **For `business` (or second pass of `both`):** Invoke **`business-memory`** (`setup` when missing orientation/indexes, then targeted `consolidate` for the approved proposal and `00-project-status/projects/*.md` federation records, followed by `memory_graph.py <businessRoot> --write` and `--check`). Preserve `observation` / `hypothesis` authority on code-derived items unless explicitly confirmed by the user. Under separate local-cache authorization, run `local-memory link` and `check` for each verified project in `sourceProjects`. Never write into `businessRoot` directly outside `business-memory`.

Recheck affected paths for concurrent edits. Preserve equivalent content, IDs, and dates on reruns. Preserve local work and defer unauthorized reconstruction. In autonomous mode, carry unresolved questions into the report without pausing.

<exit_condition>
Every planned item has a disposition and the owning skill's publication checks (`--check` / index validation) have results or explicit blockers.
</exit_condition>

</step>

<step id="4" name="coverage-validation">

## 4. Verify coverage against the proposal

Compare every coverage matrix row and the approved or autonomous plan with the actual files. Check that each covered capability, source project, and contract has a reachable owner, each planned document exists or has a recorded gap, and navigation agrees with the final inventory. Include reused documents in this comparison.

<exit_condition>
Apply the owning memory skill's completion gate (`project-memory` and/or `business-memory --check`). Report completion only when required checks pass and the authorized scope is covered. Report partial coverage for evidence gaps or unassessed areas, and blocked validation for required checks that failed or could not run. Preserve both findings when they coexist.
</exit_condition>

</step>

</process>

<output_format>

## Report the result

- **Interactive** — summarize the result against the approved proposal in
  Markdown. Highlight deviations and decisions that remain open.
- **Autonomous** — return the outcome and assessed scope first, followed by
  a concise handoff to the caller. Include blockers and their impact.

In both modes, identify created, updated, and reused paths or groups, material
consolidations, checks actually run, and outstanding gaps. Distinguish
structural validation from evidence coverage.

</output_format>

</memory_setup>
