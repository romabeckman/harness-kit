# Phase 06 — Sequencing

Apply the [phase contract](../phase-contract.md). Require candidate outcomes and a prioritization objective or supplied order. Reuse value, effort, impact, frequency, commitments, dependencies and confidence where available.

## Commercial order

1. Compare candidates within the requested scope. Explain each rank in one sentence. Neither journey position, document order nor a prerequisite alone establishes commercial priority. Preserve justified ties.
2. Distinguish human-approved `confirmed` ranks, grounded `proposed` ranks and unranked `pending` items. In Interactive, present the proposed order and prefer one comparative question resolving multiple ranks where a material choice remains. Preserve explicit ordering evidence.
3. For rank-only requests, stop at the priority result. Do not assign delivery waves implicitly.

## MVP and waves when requested

1. Select the smallest end-to-end increment testing a core hypothesis for at least one persona. Reject technical-layer-only increments. Never schedule an outcome before an unresolved functional or external prerequisite. Report cycles and missing prerequisites.
2. Apply the removal test repeatedly. Defer each nonbinding item whose removal preserves a usable journey and measurable hypothesis. Identify any remaining binding constraint. If validation is infeasible, propose a smaller experiment or record the gap.
3. Balance oversized or low-confidence work across waves when feasible. Prioritize high-value or high-learning outcomes once prerequisites are satisfied. Identify selected and deferred items and the decision needed for independent follow-up.
4. For each wave record outcome, riskiest assumption, metric, observation window, evidence owner and decision rule. Mark unknowns explicitly. Reassess subsequent waves using actual results.

## Result

Return `priority` content with `rank`, `status`, `reason` per candidate. For wave requests include `sequence` content with `waves`, `selected`, `deferred`, `dependencies` and `blockers`. Complete when each candidate is accounted for, unresolved trade-offs are identified and any proposed MVP passes the removal and prerequisite checks.

In writable integrated product sessions, refresh `PBB.md` (`PBB-Contract: 2`) through `pbb-design` per [progressive PBB canvas](../memory-integration.md#progressive-pbb-canvas) with selected/deferred PBIs before marking `06 — Sequencing` `completed`. When the operator splits sequenced waves into separate `change:*` records, apply [splitting a change](../../../business-memory/references/CHANGE-LIFECYCLE.md#splitting-a-change) so every resulting change is self-contained (never an active umbrella change with child shells).
