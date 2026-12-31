## Architectural invariants

1. **Single source of state.** Persist initiative state exclusively in the canonical `change` record (`00-project-status/changes/<id>.md`) using `## UPSTREAM CHECKPOINT` without adding keys to the v1 `memory` JSON block. **Never** create `docs/upstream/`, `workspaces/upstream/`, `UPSTREAM-STATE.json`, `UPSTREAM.md`, `MVP-CANVAS.md`, or any `run-upstream`-specific state folder or file in the working repository or `business-repository`.
2. **Initiative isolation & shared baseline.** One initiative maps to one stable `change:<id>`. Multiple active changes may run simultaneously on the same domain scope without copying domain files or auto-merging scopes. `change-id` and `pbb-id` are independent identifiers; an initiative may have no PBB, one active PBB, or multiple linked packages with one unambiguous active `PBB ID` in `UPSTREAM CHECKPOINT`.
3. **Authority separation.** Distinguish `hypothesis`, `proposal`, `human-validated decision`, and `effective operational behavior`. Generating a PBB package, UI prototype, or synthesis never approves business rules, promotes change lifecycle automatically, or authorizes implementation.
4. **Memory boundary.** Execute scoped retrieval, impact analysis, semantic revisions, validation and publication via the [business-memory](../../business-memory/SKILL.md) local skill and its CLI (`scripts/bm.py` or specialized scripts `memory_graph.py`, `initiative_memory.py`, `business_design.py`) — `business-memory` is a local skill executed by this agent, NOT an external service or separate writer tool. Use its verified change packet for resume and handoff. NEVER edit `00-project-status/changes/<id>.md` ad hoc outside `business-memory`'s guarded CLI/protocol, and NEVER claim a writable session lacks a Business Memory writer or checkpoint publisher.
5. **Orchestrated invocation.** Set `invocation=Orchestrated` explicitly for upstream delegation, independently of Interactive or Autonomous mode. Forward both through nested calls. Only the orchestrator communicates with the participant. Collect specialist questions and evidence gaps, resolve them from existing decisions first, then follow the interaction policy. Resume the same phase with the answer or disposition.

- **Parking lot for off-phase ideas.** In integrated mode, when a participant raises a valuable idea outside the active phase or current MVP scope, acknowledge it explicitly and ask business-memory to park it in `## CURRENT STATE` (`### Parking Lot`) of the `change` record (never a separate file) so it can be revisited in `04 — Design`, `06 — Sequencing`, or a later wave without derailing the active step.

## Facilitation cycle (every phase)

Apply the [entry and readiness procedure](phases/00-bootstrap.md) on integrated start or resume, then run each selected phase through one facilitation loop:

1. Request the [scoped context](memory-integration.md) for the active phase. Apply [conflict routing](concurrency.md) before proceeding.
2. Execute 01-08 through the [phase contract](phase-contract.md). Resolve [managed operations](../../business-memory/references/INITIATIVE-MEMORY.md#managed-operations) before writing. For any prototype request, including early generation, resolve the [prototype destination](memory-integration.md#prototype-publication) before delegation. Apply its [invalid result recovery](phase-contract.md#invalid-result-recovery) before choosing a participant message. For 09 use the [handoff contract](handoff-contract.md) directly.
3. Identify outcomes, uncertainties, impact and the next material decision for review. For any generated prototype, obtain verified locators through [prototype publication](memory-integration.md#prototype-publication) before the semantic checkpoint.
4. Set proposed phase status and next action using [lifecycle](lifecycle.md) and any phase-specific mapping. For integrated sessions [reconcile the interview](memory-integration.md#interview-continuity) before publication. For each distinct result or decision submit one [milestone request](milestone-contract.md) to business-memory with the decision delta, specialist results, scope, affected phases, proposed status and next action. Await publication before advancing or pausing. In read-only sessions report the proposed delta without submitting a write.
5. After semantic confirmation in 01-08, apply the [progressive PBB canvas](memory-integration.md#progressive-pbb-canvas) through `pbb-design` before yielding or advancing. Verify persistence and the phase gate. On failure follow [recovery](concurrency.md). Synchronize only within explicit VCS authorization.
6. After saving a verified handoff, apply the [terminal handoff](handoff-contract.md#terminal-handoff) before ordinary continuation in either mode. Otherwise, use [turn routing](interactive.md#interactive-turn-routing) for interactive sessions and [checkpoint and continuation rules](lifecycle.md#autonomous-continuation) for autonomous sessions.

## Stop and pause rules

Halt progression and report current `change-id`, milestone, checkpoint status, and concrete next action whenever:

- `business-repository` root is unknown, inaccessible, or structurally invalid (`--check` fails with unrecoverable corruption).
- Multiple active changes match the requested scope during bootstrap and the participant has not selected whether to resume a specific `change-id` or create a new initiative.
- Required write or VCS synchronization lacks authorization (operate read-only with explicit non-persistence notice until authorized).
- Business-memory reports unresolved concurrent edits after [conflict handling](concurrency.md).
- Contradictory domain rules/decisions block consolidation or handoff (`Consolidation: conflict_blocked`), or essential working artifacts are `unavailable` / `local_only` before an operation requiring the shared original.
- The participant pauses explicitly, completes the selected execution mode, or reaches `09 — Handoff` awaiting explicit target selection and human authorization.
