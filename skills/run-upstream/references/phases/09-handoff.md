# Phase 09 — Handoff

Execute final baseline reconciliation, verify working-artifact availability and target consumer gates, record explicit human authorization, and emit the canonical handoff packet ([../handoff-contract.md](../handoff-contract.md)).

## Procedure

1. Request reconciliation, attachment verification and the [M08 audit](08-synthesis.md) if coverage is missing or stale.
2. Confirm destination and selected scope. Obtain explicit authorization as required by the [handoff contract](../handoff-contract.md). Apply [partial scope rules](../lifecycle.md). Request [compatibility publication](../memory-integration.md#compatibility-publication) when the destination requires it.
3. Request M09 through business-memory with the eligibility result, authorization evidence and remaining gaps. Emit the verified packet only after the corresponding checkpoint succeeds. Invoke a consumer only on explicit instruction.
