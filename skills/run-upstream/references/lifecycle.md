# Lifecycle and Phase States

`run-upstream` tracks fine-grained facilitation progress inside `## UPSTREAM CHECKPOINT` while preserving `business-memory`'s canonical `change` lifecycle. Phase statuses and milestones never replace `change.state`.

## Upstream phase statuses (`UPSTREAM CHECKPOINT` table)

Every checkpoint tracks the 9 canonical phases in fixed order: `Discovery`, `Vision`, `Personas`, `Design`, `Assessment`, `Sequencing`, `Prototyping`, `Synthesis`, `Handoff` (`Current phase` may additionally be `bootstrap` during `00 — Bootstrap`).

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

## Canonical change lifecycle (`memory.state`)

Preserve `business-memory` [STATE-RULES.md](../../business-memory/references/STATE-RULES.md):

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
2. **Keep `change.state` at `discovery`**—`memory_graph.py --check` rejects promoting the whole change to `ready_for_refinement` or beyond while `Deferred PBIs` remain on that change.
3. Track per-slice delivery progress in `## DELIVERY PROGRESS` once downstream work starts, **or**, when independent delivery lifecycles are required, obtain an explicit human decision to split the deferred PBIs into a separate linked `change:*` record (clearing `Deferred PBIs` on the promoted change and wiring cross-change references in `## TRACEABILITY`).

## Reopening and archival continuity

- Terminal changes (`delivered` or `cancelled`) auto-archive to `00-project-status/changes/archived/<id>.md` only through `business-memory` once the Archival Gate passes (all durable knowledge promoted and no unimplemented PBIs buried inside).
- If an upstream request revisits an archived feature or rule, reopen `00-project-status/changes/archived/<id>.md` back to `00-project-status/changes/<id>.md` with its stable `id`, set `state: "discovery"`, preserve prior `## HISTORY`, increment `Checkpoint revision`, and mark affected phases `in_progress` or `stale`.
