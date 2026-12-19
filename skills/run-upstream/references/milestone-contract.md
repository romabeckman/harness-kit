# Milestone Contract and Progressive Persistence

Milestones are review checkpoints, not linear maturity locks. They may occur out of order, repeat when phases reopen, or carry explicit qualifiers: `(partial)`, `(waived)`, or `(reopened)`.

## Milestone catalog

| Milestone | Trigger | Minimum `business-memory` update |
| --- | --- | --- |
| `M00 — Context loaded` | Session start or resume with resolved repository, `change-id`, scope, baseline, and mode. | Create/update change `## UPSTREAM CHECKPOINT` (`Mode`, `Scope`, `Current phase`, `Baseline revision`, `Checkpoint revision`), `## NEXT ACTION`, and artifact availability check. |
| `M01 — Discovery reviewed` | Problem framing, evidence, constraints, and hypotheses reviewed (or paused mid-discovery as `M01 (partial)`). | Change semantic synthesis, evidence locators, hypotheses, open uncertainties, and any approved reusable problem brief facts (`03-product/product-briefs/`). |
| `M02 — Vision reviewed` | Product/change vision and `Is / Is Not / Does / Does Not` boundaries reviewed. | Vision statement, scope boundaries, objectives, and success criteria in `01-business/strategy/` (when durable/approved) and change summary. |
| `M03 — Users and journeys reviewed` | Actors, expectations, and key flows reviewed. | Reusable personas/journeys/processes in `03-product/` and `02-processes/` (when approved) plus PBB/change traceability. |
| `M04 — PBB reviewed` | PBB package or subset reviewed. | Active `PBB ID`, qualified `Artifact` locator and `Artifact availability`, atomic rules/capabilities promoted if approved, and open `Qxx`/`Axx` gaps noted. |
| `M05 — Assessment reviewed` | Value, relative effort, risks, feasibility, and dependencies reviewed. | Business/UX/Technical uncertainties in change `## CURRENT STATE`, plus durable cross-change risks/dependencies in `00-project-status/`. |
| `M06 — MVP sequenced` | MVP slice, priorities, and delivery waves reviewed. | `Selected PBIs` / `Deferred PBIs`, PBB rank references, and authorized wave updates in `00-project-status/roadmap.md`. |
| `M07 — Prototype reviewed` | UI prototype reviewed, or explicitly waived (`M07 (waived)`). | `Prototype` locator with `(fidelity, behavior, review_status)` or `waived (<justification>)`, review feedback, reopened phases if any, and approved UX baselines in `03-product/design/`. |
| `M08 — Synthesis reviewed` | End-to-end MVP/vision synthesis, metrics, and traceability gaps reviewed. | Consolidated vision/MVP/roadmap alignment, expected outcomes/metrics, explicit assumptions, and remaining gaps. |
| `M09 — Handoff recorded` | Reconciled scope, target destination, and human handoff authorization approved. | Reconciled baseline revision, `shared` artifact verification, `Selected PBIs`/`Deferred PBIs`, `Handoff target`, `Handoff authorization`, and consumer handoff summary. |

## Additional checkpoint triggers

Write an incremental checkpoint update (incrementing `Checkpoint revision`) whenever any of these events occurs—do **not** persist every chat turn or internal chain-of-thought:

1. Material human decision accepted, replaced, or reversed.
2. Scope boundary expansion, reduction, or split across changes.
3. Detection of a domain conflict, cross-change overlap, or external blocker.
4. Invalidation of a previously recorded hypothesis.
5. Approval of durable domain knowledge for promotion.
6. Material change to a `03-product/design/backlogs/<pbb-id>/` package or UI prototype revision/availability.
7. Explicit operator pause or mode switch.
8. Pre-handoff reconciliation check.

## Three distinct persistence operations

Never conflate checkpointing, consolidation, and repository synchronization:

| Operation | Scope & authority | Failure / partial rule |
| --- | --- | --- |
| **1. Checkpoint** | Writes working continuity (`## UPSTREAM CHECKPOINT`, `## CURRENT STATE`, `## NEXT ACTION`, `## BLOCKERS`, `## EVIDENCE`, `## HISTORY`) in the `change` record, including unconfirmed hypotheses and open conflicts. | Must be written even when domain consolidation is blocked (`Consolidation: conflict_blocked` or `pending`). |
| **2. Consolidation** | Promotes only grounded, human-authorized durable business knowledge to canonical `01`–`05` records via `business-memory` rules, marking incoming non-operational clauses `[Pending delivery: change:<id>]`. | Never promote model suggestions, exploratory prototypes, or unapproved proposals as effective rules. If consolidation fails, set `Consolidation: failed` and keep the pending action visible. |
| **3. Synchronization** | Publishes local commits/pushes to shared remotes strictly per user VCS authorization. | Local file writes are not automatically shared. If remote sync is unauthorized or fails, set `Sync: local_only` or `failed`; never present the checkpoint as fully shared when essential working artifacts remain `local_only`. |

### Read-only fallback

Request scoped write authorization during `00 — Bootstrap`. If the operator declines or restricts writes, run facilitation in **read-only mode**: present synthesis and recommended checkpoint diffs in chat, run only `--retrieve` / `--find` / `--check`, and state explicitly at every pause that **no changes were persisted to `business-repository`**.
