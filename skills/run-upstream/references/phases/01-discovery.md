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
3. Delegate the `discovery` slice for full, design or linked PBB work. For standalone discovery send grounded findings directly to business-memory.
4. Request M01 with the objective, evidence, hypotheses, unknowns, Business/UX/Technical gaps, review disposition and next question. Use partial status while review is pending.
