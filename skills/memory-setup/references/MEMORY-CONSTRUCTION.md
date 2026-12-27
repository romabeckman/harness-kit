# Phase 4: Memory Construction

Execute this phase only after the Phase 3 Review Gate resolves to build (approved interactively or adopted in autonomous mode). Never write files on read-only, proposal-only, or canceled runs.

## 1. Common Construction Guardrails

- Recheck affected paths for concurrent edits before writing.
- Preserve equivalent content, stable IDs, and prior dates on reruns; never touch unrelated files or `docs/harness-history/`.
- Preserve local work and defer unauthorized reconstruction.
- **Material scope/structure drift:** If construction uncovers a material change in scope, ownership, or structure:
  - Interactive mode: return to [Phase 3 Review Gate](MACRO-PROPOSAL.md#4-review-gate-decide-whether-to-build) before applying affected writes.
  - Autonomous mode: keep work within authorized scope and carry unresolved questions into Phase 5 without pausing.
- Routine corrections within the approved plan proceed without re-gating.

## 2. Build by Target Type

### For `project` (or first pass of `both`) — unchanged flow

Invoke `project-memory` for **Full review** across the authorized scope:
1. Pass `projectRoot`, execution mode, allowed paths, approved proposal, coverage matrix, source locators, existing IDs, decisions, and gaps.
2. Complete consolidation, digest curation (`docs/.digest.md <= 5,000` LF chars, `< 60` lines), and publication checks (`generate_docs_graph.py`, `validate_ontology.py`, `docs/README.md`, whole-file `<= 20,000` LF chars) per [project-memory INDEX-RULES](../../project-memory/references/INDEX-RULES.md).

### For `business` (or second pass of `both`)

**NEVER** write into `businessRoot` directly outside `business-memory`. Route all canonical writes and index generation through `business-memory` and local cache updates through `local-memory`:

1. **Reconcile Phase 2 prerequisites:** Reuse the Business Memory orientation and `.local-memory.toml` mappings established in Phase 2. Run `business-memory` `setup` or `local-memory link` + `check` only for newly added projects or unresolved items from Phase 3.
2. **Populate approved records via `business-memory` (`consolidate`):**
   - **`00-project-status/`:** Enrich `overview.md`, create/update `projects/<id>.md` for every mapped project (matching `.local-memory.toml` `project:<id>` without storing machine-specific absolute paths in canonical records), and populate `dependencies.md` / `risks.md` when approved and evidenced.
   - **`01`–`05` areas:** Populate the approved files across `01-business/`, `02-processes/<scope>/`, `03-product/`, `04-architecture/`, and `05-knowledge/` conforming to [business-memory DOCUMENT-CONTRACT](../../business-memory/references/DOCUMENT-CONTRACT.md) (fenced `memory` JSON, required H2 sections, whole-file `<= 20,000` LF chars).
   - **Epistemic authority:** Keep code-derived rules and intents strictly as `observation` or `hypothesis` unless explicitly confirmed as approved by the user in Phase 3. Never fabricate `00-project-status/changes/`, `pbb/` packages, or `UPSTREAM CHECKPOINT`.
3. **Curate orientation & publish derived indexes:**
   - Enrich root `AGENTS.md`, `README.md`, and `.digest.md` (`<= 5,000` LF chars, `< 60` lines) with discovered domain context.
   - Run `python <business-memory>/scripts/memory_graph.py <businessRoot> --write` followed by `--check` per [business-memory INDEX-RULES](../../business-memory/references/INDEX-RULES.md#cli-reference-scriptsmemory_graphpy).

## 3. Exit Condition

- Every planned item from Phase 3 has an explicit disposition (`created`, `updated`, `reused`, `deferred`, or `blocked`).
- The owning skill's publication checks (`project-memory` validation and/or `business-memory --check`) have observed pass/fail results or explicit blockers.
