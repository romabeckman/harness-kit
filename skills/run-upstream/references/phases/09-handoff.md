# Phase 09 — Handoff

Execute final baseline reconciliation, verify working-artifact availability and target consumer gates, record explicit human authorization, and emit the canonical handoff packet ([../handoff-contract.md](../handoff-contract.md)).

## Procedure

1. Request reconciliation, attachment verification and the [M08 audit](08-synthesis.md) if coverage is missing or stale.
2. Apply the [destination gate matrix](../handoff-contract.md#destination-gate-matrix) before proposing a destination or requesting authorization. Offer ONLY `pause` (close/complete upstream and pause here) or `run-downstream` — NEVER propose `direct-development` or `scope-refinement`. Confirm selected scope under the [partial scope rules](../lifecycle.md). Verify the [current canvas](../memory-integration.md#progressive-pbb-canvas) against the selected revision. Reuse it unchanged. Repair missing or stale required content before obtaining explicit authorization.
3. Request M09 through business-memory with the eligibility result, authorization evidence and remaining gaps. Once the checkpoint succeeds and the handoff is verified, exit through [Terminal handoff](../handoff-contract.md#terminal-handoff).
