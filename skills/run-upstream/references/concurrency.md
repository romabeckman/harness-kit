# Conflict routing

Ask business-memory for [reconciliation](../../business-memory/references/UPSTREAM-CHECKPOINT.md#parallel-changes-and-optimistic-reconciliation) on resume, before publication and before handoff.

- Independent or compatible evidence permits continuation. Reopen only phases affected by drift.
- For conflicting scope, rules or decisions, surface both positions. Request a blocked checkpoint and a participant decision in Interactive mode. Preserve unresolved gaps in Autonomous mode.
- On a stale fingerprint, request fresh semantic context and a new fingerprint. Reapply only compatible decisions. Retry once against the refreshed baseline, then surface any remaining conflict.
- On missing evidence or failed import, retain the working result for recovery. Request a gap checkpoint against the last verified state. Continue independent discussion only.
- On publication or sync failure, report the last verified local and shared revisions separately. Resume synchronization through business-memory when authorized.

## Blocker recovery routing

Preserve verified state and partial evidence on every blocker (never reset progress to `M00`):

| Blocker | Minimal recovery action | Owner |
| --- | --- | --- |
| Root inaccessible / `--check` fails / `stale fingerprint` | Verify `--business-root`, reload fresh context and retry once with refreshed fingerprint | `business-memory` |
| Multiple matching active changes or missing authority | Present candidates or request missing write/VCS permission (or continue read-only) | Operator + `run-upstream` |
| Conflicting domain rules (`conflict_blocked`) | Surface both positions, record `blocked` checkpoint and obtain domain decision | Domain owner + `business-memory` |
| `handoff.py` exit `2`, unready PBI, or pending prototype review | Repair owning phase, review prototype, or move unready items to `Deferred PBIs` (or authorize `local_only` exception if VCS-only gap) | `run-upstream` + Operator |
| Technical architecture / implementation question raised | Pause affected technical detail and provide explicit `run-downstream` invocation | `run-downstream` |
