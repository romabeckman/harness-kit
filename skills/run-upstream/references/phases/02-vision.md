# Phase 02 — Vision

Delimit the product or initiative vision, explicit Lean Inception scope boundaries (`Is / Is Not / Does / Does Not`), business objectives, and measurable success criteria, aligning the initiative with domain-wide strategy guardrails.

## Inputs and selective entry (`vision` mode)

- Grounded problem/opportunity context from `M01` (`01 — Discovery`), **or**—in standalone `vision` mode when `01 — Discovery` is omitted—existing `01-business/strategy/*` records, living `01-business/capabilities/*`, and operator-supplied strategic intent (leaving `Discovery: pending`, never `completed`).
- Domain-wide `global_guardrails` (`01-business/strategy/*`, `01-business/glossary/*`) and active `concurrent_changes` sharing the scope.

## Facilitation steps

1. **Ground against existing domain strategy.**
   - Compare requested intent against `01-business/strategy/vision.md` (or owning strategy document) and living capabilities. Surface where the initiative extends, narrows, or contradicts active `Is / Is Not / Does / Does Not` guardrails or sibling `concurrent_changes`.
2. **Co-create Lean Inception vision & boundary matrix (one material question at a time).**
   - **Vision statement template:** *"For `[target audience]`, whose `[need / problem]`, `[product / initiative]` is a `[category / capability slice]` that `[core outcome / benefit]`. Unlike `[current AS-IS / alternative]`, it `[primary differentiator]`."*
   - **Boundary matrix (`Is / Is Not / Does / Does Not`):** formulate atomic, testable boundary obligations separating product identity (`Is` / `Is Not`) from operational behavior (`Does` / `Does Not`) to prevent scope creep and clarify adjacency with parallel changes.
   - **Quality & product trade-offs (forced relative ranking):** elicit applicable non-functional and product quality dimensions (e.g., simplicity, security, performance, flexibility, traceability, integrity, multi-platform, compliance) and require a **strictly relative ranking without ties** (e.g., unique weights `1..N` or explicit top-vs-bottom trade-offs) so the participant states what is prioritized *at the expense of* what. Identify which trade-offs apply across initiatives.
   - **Objectives & success signals:** capture observable business outcomes and target metrics. Never invent target numbers; qualify unapproved or baseline-free metric targets explicitly as `hypothesis`.
3. Delegate approved vision changes to the PBB `selective-review` slice when linked. Route contradicting boundaries through [conflict handling](../concurrency.md). Request M02 with the vision, boundaries, ranked trade-offs, metrics and authority of each decision.
