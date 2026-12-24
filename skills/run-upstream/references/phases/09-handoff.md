# Phase 09 — Handoff

Execute final baseline reconciliation, verify working-artifact availability and target consumer gates, record explicit human authorization, and emit the canonical handoff packet ([../handoff-contract.md](../handoff-contract.md)).

## Procedure

1. Request reconciliation, attachment verification and the [M08 audit](08-synthesis.md) if coverage is missing or stale.
2. Apply the [destination gate matrix](../handoff-contract.md#destination-gate-matrix) before proposing a destination or requesting authorization. Offer ONLY: (a) **conclude upstream and mark ready for downstream (`run-downstream`)** — requires verified `PBB.md` (`PBB-Contract: 2`), `handoff.py` verification and explicit authorization, then closes cleanly via [Terminal handoff](../handoff-contract.md#terminal-handoff) so downstream can start now or later; or (b) **pause to review later (`pause`)** — saves progress as `Handoff: deferred` without authorizing downstream *(warning: starting `run-downstream` before completing handoff will block/flag incomplete upstream)*. NEVER propose `direct-development` or `scope-refinement`. Confirm selected scope under the [partial scope rules](../lifecycle.md). Verify the [current canvas](../memory-integration.md#progressive-pbb-canvas) against the selected revision. Reuse it unchanged. Repair missing or stale required content (including materializing a missing `PBB.md` via `pbb-design`) before obtaining explicit authorization for `run-downstream`.
3. Request M09 through business-memory with the eligibility result, authorization evidence and remaining gaps. Once the checkpoint succeeds and the handoff is verified, exit through [Terminal handoff](../handoff-contract.md#terminal-handoff).
