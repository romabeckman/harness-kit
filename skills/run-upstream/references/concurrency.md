# Conflict routing

Ask business-memory for [reconciliation](../../business-memory/references/STATE-RULES.md#parallel-changes-and-optimistic-reconciliation) on resume, before publication and before handoff.

- Independent or compatible evidence permits continuation. Reopen only phases affected by drift.
- For conflicting scope, rules or decisions, surface both positions. Request a blocked checkpoint and a participant decision in Interactive mode. Preserve unresolved gaps in Autonomous mode.
- On a stale fingerprint, request fresh semantic context and a new fingerprint. Reapply only compatible decisions. Retry once against the refreshed baseline, then surface any remaining conflict.
- On missing evidence or failed import, retain the working result for recovery. Request a gap checkpoint against the last verified state. Continue independent discussion only.
- On publication or sync failure, report the last verified local and shared revisions separately. Resume synchronization through business-memory when authorized.
