# Phase 08 — Synthesis and review

Apply the [phase contract](../phase-contract.md). Require identified claims, decisions, journeys or outcomes to review. Use supplied authority, evidence, scope and related records. For selective review, restrict checks to the affected relationships.

1. Verify each item against its functionality, persona, main problem and expectation. Check both directions, including inherited assumptions, open questions, decisions, supersessions and evidence. Separate source coverage from behavioral completeness. For earlier discovery work, verify only relationships applicable to the supplied material.
2. Reconstruct an ordinary journey, a blocked or exceptional path and the effect of a revised decision where applicable. Check rules, acceptance criteria, dependencies, integration constraints, quality obligations and omitted states. Identify conflicts with both sources and keep unresolved authority explicit.
3. For changed decisions, identify impacted outcomes, benefits, relative priorities, readiness and links. Preserve independent results. For read-only review report findings by severity without edits. Otherwise return scoped corrections and decisions requiring review.
4. For MVP synthesis only, reconcile seven dimensions: segmented personas, proposal, expected result or hypothesis, metrics, selected functionality and backlog, journeys improved, and cost or schedule constraints. Distinguish selected and deferred work. Report ungrounded estimates as unknown. Include risks and residual Business, UX and Technical questions.

## Result

Return `review` content with `scope`, `coverage`, `findings`, `decisions` and `impact`. Include `synthesis` with the seven dimensions when requested. Complete when findings identify severity, evidence, affected records and next action, and uncovered obligations remain visible. Never infer approval from structural completeness.

When transitioning to `09 — Handoff`, offer ONLY two destinations (one option per line) per [destination gate matrix](../handoff-contract.md#destination-gate-matrix):
- **A. Conclude upstream and mark ready for downstream (`run-downstream`)** *(Recommended)* — requires published `PBB.md` (`PBB-Contract: 2`), `handoff.py` check and explicit authorization; closes upstream cleanly via [Terminal handoff](../handoff-contract.md#terminal-handoff) so downstream can start now or later.
- **B. Pause to review later (`pause`)** — saves progress as `Handoff: deferred` without authorizing downstream *(warning: starting `run-downstream` before completing handoff will block/flag incomplete upstream)*.

NEVER offer `direct-development` or `scope-refinement`.
