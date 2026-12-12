---
schema_version: 1
id: sandbox-delivery-concurrent-rollback
revision: 1
status: candidate
feature_node_id: "F003"
phase: before-red
applies_when: "A task changes host-side delivery rollback or how local edits are preserved after a partial apply."
proposed_action: "Inject an edit to a completed path before forcing a later operation to fail. Assert that compensation preserves the edited content, restores unchanged paths where possible, and reports the conflict."
skip_when: "Equivalent coverage places the edit after the SDK writes and before the rollback for the same change kind."
prediction: "A rollback that restores paths without checking their current identity overwrites the injected edit."
refutation: "The existing test suite catches the same failure under the same timing, or the path cannot be edited while the transaction is active."
review_trigger: "The next distinct task changing host delivery compensation or conflict reporting."
---

## Origin evidence

- Project `sdk`, session `sdk-sandbox-tdd-20261212-01`, attempt 1. `src/sandbox/delivery/__tests__/delivery-adapters.test.ts`, `SC24: preserves concurrent edits to a %s file during rollback`, injects a host edit after delivery has changed the path for modified, removed and added files.
- Project `sdk`, session `sdk-sandbox-tdd-20261212-01`, attempt 1. `src/sandbox/delivery/HostWorkspaceDeliveryAdapter.ts`, `applyAtomic` and `undoWrite`, check written file identity while unwinding completed operations.
- Project `sdk`, session `sdk-sandbox-tdd-20261212-01`, attempt 1. `docs/SANDBOX-PBB.md`, `PBI13`, requires preserving unrelated local changes when a feature is delivered.

## Evaluations

Awaiting independent evaluation.

## Outcome

Candidate awaiting the next distinct matching task.
