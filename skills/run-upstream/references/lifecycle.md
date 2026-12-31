# Lifecycle and Phase States

`run-upstream` tracks fine-grained facilitation progress inside `## UPSTREAM CHECKPOINT` while preserving `business-memory`'s canonical `change` lifecycle. Phase statuses and milestones never replace `change.state`.

## Upstream phase statuses (`UPSTREAM CHECKPOINT` table)

For transitions to `completed` in 01–08, supply [phase acceptance evidence](../../business-memory/references/INITIATIVE-MEMORY.md#phase-acceptance) before publication. An unresolved review stays `awaiting_review`.

Every checkpoint tracks the 9 canonical phases in fixed order: `Discovery`, `Vision`, `Personas`, `Design`, `Assessment`, `Sequencing`, `Prototyping`, `Synthesis`, `Handoff` (`Current phase` may additionally be `bootstrap` during `00 — Preparation`).

| Phase status | Meaning | Transition & validation rules |
| --- | --- | --- |
| `pending` | Phase not yet started in this initiative. | Default initial state; omitted phases remain `pending`. |
| `in_progress` | Active facilitation, artifact editing, or reopened revision underway. | Entered on phase start or when feedback reopens a `completed`/`stale` phase. |
| `awaiting_review` | Proposal or artifact materialized; waiting for human disposition. | Does not authorize durable consolidation until reviewed. |
| `completed` | Phase outputs reviewed and accepted (with any open gaps explicitly recorded). | May regress to `stale` on baseline drift or `in_progress` on new feedback. |
| `skipped` | Phase intentionally omitted as inapplicable or waived. | Requires explicit justification in table `Notes`, `Prototype: waived (...)`, or `## HISTORY`; never counts as executed validation. |
| `deferred` | Phase intentionally postponed to a later session or wave. | Preserves open questions/scope for later resumption. |
| `blocked` | Phase halted by an external dependency, missing artifact, or conflict. | Must describe the active impediment in `## BLOCKERS` (set change `blocked: true` when the whole initiative cannot progress). |
| `stale` | Previously reviewed phase invalidated by a canonical domain baseline change. | Must be re-evaluated before `Handoff` can reach `completed`. |

## Autonomous continuation

Map the phase result to the checkpoint after preserving evidence and the original source authority. Apply the [Phase 07 mapping](phases/07-prototyping.md#integrated-checkpoint) for prototypes.

| Outcome | Checkpoint and next action |
| --- | --- |
| `COMPLETED` with applicable verified human acceptance | Set `completed` if the phase criteria pass. Continue the authorized route. |
| `COMPLETED` with a grounded recommendation pending human disposition | Save it with provisional authority. Set `awaiting_review` and record the decision needed. Continue phases whose inputs permit provisional evidence. |
| Essential input missing or execution failed after recovery | Save verified partial evidence and set `blocked` for the affected phase. Identify the missing prerequisite or recovery action. Continue independent phases only. |

When the remaining work requires human review or authorization, return the verified progress and concrete next action. Keep the pending gate in the checkpoint. Never infer approval from a phase envelope, a draft, or a successful save.

## Canonical change lifecycle (`memory.state`)

Preserve `business-memory` [CHANGE-LIFECYCLE.md](../../business-memory/references/CHANGE-LIFECYCLE.md#lifecycle):

```text
proposed → discovery → ready_for_refinement → refining
         → ready_for_implementation → in_development → validated → delivered
```

Explicit dispositions: `deferred`, `cancelled`.

| `change.state` | Upstream alignment |
| --- | --- |
| `proposed` | Initiative registered at bootstrap before active discovery work begins, or reopened prior to active facilitation. |
| `discovery` | Default state throughout active `run-upstream` facilitation (`01 — Discovery` through `08 — Synthesis`, and partial handoffs retaining unrefined PBIs). |
| `ready_for_refinement` | Promoted only when all required in-scope PBIs of the change are `ready_for_refinement`, core business decisions are grounded, and no `Deferred PBIs` remain in discovery on the same change. |
| `ready_for_implementation` | Promoted only when implementation-ready specifications, rules, acceptance criteria, and dependencies are verified; implementation authorization is still recorded separately (`Handoff authorization`). |
| `deferred` / `cancelled` | Explicit human disposition with authority recorded in `## CURRENT STATE` and `## HISTORY`. |

## Partial handoff and split initiatives

When only an MVP subset of PBIs is selected for handoff while remaining PBIs stay in discovery:

1. Record selected items in `- Selected PBIs: pbb:<pbb-id>:PBI01, ...` and remaining discovery items in `- Deferred PBIs: pbb:<pbb-id>:PBI02, ...`.
2. Request discovery status for the originating change while deferred PBIs remain.
3. Track per-slice delivery progress in `## DELIVERY PROGRESS` once downstream work starts, **or**, when independent delivery lifecycles are required, obtain an explicit human decision to split per [splitting a change](../../business-memory/references/CHANGE-LIFECYCLE.md#splitting-a-change): NEVER keep an active umbrella/parent change with shared PBBs or "inherited" child changes; materialize each resulting change as a self-contained initiative with its own sliced `PBB.md`, and shrink or archive (`cancelled`) the original change.

## Reopening and archival continuity

- Terminal changes (`delivered` or `cancelled`) auto-archive to `00-project-status/changes/archived/<id>.md` only through `business-memory` once the Archival Gate passes (all durable knowledge promoted and no unimplemented PBIs buried inside).
- For an archived initiative, request reopening through business-memory. Reassess affected phases and prior authorizations.
