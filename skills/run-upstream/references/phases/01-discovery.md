# Phase 01 — Discovery

Understand the business problem, opportunity, AS-IS vs. TO-BE context, supporting evidence, constraints, hypotheses, and expected outcomes without jumping to technical architecture or repeating facts already grounded in `business-memory`.

## Inputs

- Grounded retrieval packet from [00-bootstrap.md](00-bootstrap.md) (`global_guardrails`, `must_read` capabilities/rules/processes, active `change` record, and `concurrent_changes` in scope).
- Existing `<business-root>/03-product/design/backlogs/<pbb-id>/PBB.md` (sections `1. Product`, `2. Problems`, `3. Expectations`, `8. Assumptions`, `9. Open Questions`) when an accessible PBB package is already associated.
- Operator-supplied problem statement, PRD, feedback, metrics, or constraints.

## Facilitation steps

1. **Inventory grounded facts and prior answers.**
   - Extract confirmed problems, current operational capabilities/rules, and prior human `Qxx` or `change` decisions.
   - Separate verified facts (`requirement` / `observation`) from unverified claims (`hypothesis`) and missing evidence.
2. Apply [adaptive discovery](../discovery.md) before selecting questions. **Facilitate material gaps one question at a time (interactive mode).**
   - Cover only unresolved material dimensions:
     1. Core problem/opportunity and affected business outcomes (who suffers the pain, trigger, observable frequency/impact).
     2. AS-IS operational behavior vs. desired TO-BE outcome.
     3. Hard business, regulatory, or operational constraints and known exclusions.
     4. Key hypotheses requiring validation and evidence sources.
   - Present retrieved domain context, one grounded recommendation with rationale, and scope impact per question. Record human disposition (`accept`, `replace`, `defer`, `unknown`) verbatim.
3. **Coordinate working artifacts (`pbb-design` `discovery` slice).**
   - When the mode/scope includes building or updating a PBB package (`full`, `design`, or existing `PBB ID`), invoke [pbb-design](../../../pbb-design/SKILL.md) in its incremental **`discovery` slice** (Steps 1–3 and 8), passing the `business-memory retrieve` packet and existing `PBB ID` (if resuming). Materialize or update `1. Product`, `2. Problems` (`PR01…`), `3. Expectations` (`EX01…`), `8. Assumptions` (`A01…`), and `9. Open Questions` (`Q01…`) while keeping unelaborated sections (`4`–`7`) valid under PBB Contract 2 (`[]` bodies / header-only `Traceability` table, `<= 20`-char `pbb-id`, stable IDs). Consume `pbb-design`'s structured return summary (`pbb_id`, created/updated IDs, human-validated `Qxx` answers, `Axx` hypotheses, Business/UX/Technical gaps, `Sxx` locators).
   - In standalone `discovery` mode without a PBB package yet (`PBB ID: none`, `Artifact: none`, `Artifact availability: none`), record all structured discovery findings directly in the `change` record so a later session can either continue discovery or initialize a PBB package without loss.
4. **Write pause-ready semantic synthesis & checkpoint (`M01`).**
   - Before pausing or advancing, ensure the `change` record contains self-contained semantic synthesis across:
     - `## OBJECTIVE`: problem/opportunity statement and expected business outcome.
     - `## CURRENT STATE`: confirmed facts, active hypotheses (explicitly labeled as hypotheses), deferred/unknown questions, and categorized **Business / UX / Technical** uncertainties.
     - `## NEXT ACTION`: exact next question, stakeholder validation, or phase to execute on resume.
     - `## EVIDENCE`: qualified locators (`repo:...`, `scope:...`, `decision:...`, `unpinned:...`) supporting each recorded finding.
     - `## HISTORY`: dated `M01` (or `M01 (partial)` when paused mid-discovery) summary.
   - Promote only approved, reusable domain problem facts to `03-product/product-briefs/`; never promote unapproved hypotheses as effective rules.
   - Update `## UPSTREAM CHECKPOINT` (`Discovery: completed` on review acceptance, `in_progress` or `awaiting_review` on partial pause; `Latest milestone: M01` or `M01 (partial)`), increment `Checkpoint revision`, and validate via `memory_graph.py --write --expect ...` and `--check`.
