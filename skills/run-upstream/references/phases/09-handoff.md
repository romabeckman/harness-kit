# Phase 09 — Handoff

Execute final baseline reconciliation, verify working-artifact availability and target consumer gates, record explicit human authorization, and emit the canonical handoff packet ([../handoff-contract.md](../handoff-contract.md)).

## Procedure

1. **Run mandatory pre-handoff reconciliation.**
   - Run `memory_graph.py "<business-root>" --retrieve --change <change-id>` (and `--impact` on touched domain records).
   - Verify `reconciliation.drifted_records` and `domain_claim_conflicts` are empty, `Last reconciled revision` matches the current reconciled revision/16-hex `baseline_fingerprint` (never `none`, `unreconciled`, or `provisional`), `Baseline snapshots` match live domain fingerprints, `Consolidation` is not `conflict_blocked` or `failed`, `Sync` is not `failed`, and no phase in `UPSTREAM CHECKPOINT` is `blocked` or `stale`.
2. **Verify working artifact & prototype availability.**
   - If `Artifact` != `none`, confirm `Artifact availability: shared` with an immutable `[repo:]<repo>@<rev>:docs/pbb/<pbb-id>/PBB.md` locator. If the package is still `local_only` or `unavailable`, halt handoff completion and resolve publication/access first (two-step publication: publish artifact revision first, then reference it in the `change`).
   - If `Prototype` is not `none` or `waived`, verify its self-contained deliverable (`README.md` structural spec, `index.html`, and lightweight local assets) is persisted under `<business-root>/03-product/design/prototypes/<change-id>/<slug>/` and referenced in `UPSTREAM CHECKPOINT` so downstream consumers can access it from `business-memory` even if `docs/pbb/` is unavailable.
3. **Select destination and verify target gate.**
   - Ask the participant to confirm the destination (`pause`, `scope-refinement`, `run-downstream`, or `direct-development`) and explicit scope (`Selected PBIs` vs. `Deferred PBIs`):
     - `pause`: persist reviewed final vision/discovery checkpoint without starting downstream.
     - `scope-refinement`: verify bounded scope, domain evidence, and explicit technical/context gap list.
     - `run-downstream`: verify PBB Contract 2 compliance, non-empty `Selected PBIs`, and `ready_for_refinement` readiness on all selected PBIs.
     - `direct-development`: verify no required architectural/DDD refinement is bypassed and all business rules, exceptions, acceptance criteria, and dependencies are resolved or explicitly accepted.
4. **Obtain explicit human authorization and enforce lifecycle rules.**
   - Require explicit human approval for any target other than `pause`, recording `- Handoff authorization: authorized (<decision-or-request-locator>)` and `- Handoff target: <target>`.
   - Apply partial-handoff lifecycle protection ([../lifecycle.md](../lifecycle.md)): if `Deferred PBIs` remain on this `change`, keep `change.state` at `discovery` (or obtain an explicit human decision to split deferred PBIs into a sibling `change:*` record before promoting `change.state` to `ready_for_refinement` or `ready_for_implementation`).
5. **Persist `M09 — Handoff recorded` and emit handoff summary.**
   - If synthesis was skipped or has no successful coverage audit for the current indexes, run the [M08 coverage audit](08-synthesis.md) before marking handoff complete. If it fails, record the findings and keep handoff pending.
   - Set `Handoff: completed`, `Latest milestone: M09`, increment `Checkpoint revision`, and run `memory_graph.py --write --change <change-id> --expect ...` followed by `--check --change <change-id>` (which mechanically verifies live `Baseline snapshots` and 16-hex `Last reconciled revision` parity for the handed-off change without breaking future domain evolution).
   - Emit the structured handoff packet (`change-id`, objective, `Selected PBIs`/`Deferred PBIs`, pinned PBB & prototype locators with fidelity/behavior caveats, canonical domain record IDs, governing rules/exceptions, confirmed quality trade-offs, acceptance criteria, risks/dependencies, accepted open gaps—including any missing stakeholder perspective such as unrepresented Business or UX validation—destination, and authorization locator). Invoke the downstream skill immediately **only** if explicitly instructed by the operator.
