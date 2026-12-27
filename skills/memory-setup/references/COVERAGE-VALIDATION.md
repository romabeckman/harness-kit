# Phase 5: Coverage Validation & Report

Verify final files against the Phase 2 coverage matrix and Phase 3 approved/autonomous plan, apply the owning skill's completion gate, and emit the final report.

## 1. Reconcile Coverage Against Actual Files

Compare every row of the coverage matrix and plan (including reused documents) against actual files on disk:

- [ ] Every covered capability, source project, supplied business document, and contract resolves to a reachable canonical owner.
- [ ] Every planned document exists or has an explicit recorded gap/deferral with rationale.
- [ ] Navigation agrees with the final inventory:
  - **`project`:** `docs/README.md`, `docs/.digest.md`, and `docs/.graph.json`.
  - **`business`:** `AGENTS.md`, `README.md`, `.digest.md`, root `.graph.json`, `02-processes/<scope>/.graph.json`, and `00-project-status/.graph.json`.
- [ ] **Federation & local cache parity (for `business` / `both`):** Verify every mapped project in `.local-memory.toml` (`local-memory check`) matches its canonical `00-project-status/projects/<id>.md` record, and confirm `memory_graph.py <businessRoot> --check` passes without unreported `UNREGISTERED_LOCAL_PROJECT` mismatches.

## 2. Completion Gate

Apply the owning skill's completion gate ([project-memory completion gate](../../project-memory/references/INDEX-RULES.md#completion-gate) and/or `business-memory --check`). Always distinguish **structural validation** from **evidence coverage**:

| Condition | Reported status |
| --- | --- |
| Required checks pass AND full authorized scope is covered with no unresolved gaps | **Completed** |
| Required checks pass, but evidence gaps, unassessed areas, inaccessible paths, or pending human rule confirmations (`observation`/`hypothesis`) remain | **Partial coverage** (structurally valid) |
| One or more required checks failed or could not run | **Blocked validation** (identify failing check, affected files, and unverified outputs) |
| Both evidence gaps and failed/unrun checks occur | Preserve and report **both** findings explicitly |

Never equate valid index structure with verified factual coverage or business-rule approval.

## 3. Final Report Contract

- **Interactive mode:** Present a concise Markdown summary measured against the approved proposal. Highlight deviations, code-derived `business` rules still awaiting human approval (`observation`/`hypothesis`), and open decisions.
- **Autonomous mode:** Return the outcome status and assessed scope first, followed by a concise handoff to the caller detailing blockers and their impact.

Include these required items in both modes:
1. **Target & destinations:** Resolved `projectRoot` and/or `businessRoot`, plus verified `.local-memory.toml` project mappings (for `business` / `both`).
2. **File dispositions:** Created, updated, reused, and deferred/blocked paths or groups.
3. **Material consolidations:** Notable merges, splits, or reconstructions performed (or deferred).
4. **Structural validation:** Exact checks actually run (`generate_docs_graph.py`, `validate_ontology.py`, `memory_graph.py --check`, `local_memory.py check`, size budgets) and their observed results.
5. **Evidence coverage & gaps:** Reconciled coverage counts, unassessed areas, conflicts, and open questions.
