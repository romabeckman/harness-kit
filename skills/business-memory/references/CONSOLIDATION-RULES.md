# Promotion and reconciliation

`business-memory` owns persistent upstream memory (`00`–`05`); `pbb-design` (`docs/pbb/`), `ui-prototype` / `read-ui-prototype`, `scope-refinement` (`docs/specs/`), and `run-downstream` (`docs/product/`) act as short-term working memory inside a project's `docs/`, orchestrated interactively by `run-upstream` via the owning `change` record's `## UPSTREAM CHECKPOINT` ([state rules](STATE-RULES.md#upstream-checkpoint-and-milestones)).

## Boundaries and provenance

- **Progressive consolidation:** Promote grounded, durable business knowledge at reviewed upstream milestones without waiting for full upstream completion. Keep working hypotheses, unapproved proposals, session checkpoints, and initiative-specific MVP synthesis notes in the `change` record — **never** in a standalone `MVP-CANVAS.md` or `docs/upstream/` folder.
- **Source hygiene:** Read only source artifacts relevant to the selected change. Preserve `PBB-Contract: 2`, its package layout, and record identities; never move or edit source artifacts.
- **Qualified sourcing:** Cite `repository@revision:<path>#<ID>` plus scope and evidence (bare `PBI01` is not globally unique). A normal package uses `docs/pbb/<package>/PBB.md`; downstream-origin features resolve PBI/source via `docs/product/DECISIONS.md` (which may record `docs/product/PBB.md` for inline or reset input). Preserve independently retrievable original sources and distinguish them from persisted copies; note whenever no immutable revision exists.
- **PROHIBITED:** Infer a business decision from code or runtime completion.

## Consolidation routing table

| Working-memory source | Canonical destination when durable and grounded |
| --- | --- |
| PBB Product / intent / boundaries | `01-business/strategy` (Product Vision and `Is / Is Not / Does / Does Not` guardrails) |
| Problems, personas | `03-product/product-briefs` (reusable domain facts only) |
| Expectations | `01-business/requirements` or `03-product/requirements`, by ownership |
| Functionalities / outcomes | `01-business/capabilities` (living capability anchor: operational, in-progress, pending slices) and `03-product/requirements` |
| PBIs / delivery rank / readiness | `00-project-status/changes` and `00-project-status/roadmap.md` waves (qualified refs, current state, Business/UX/Technical uncertainties, selected scope) |
| Flows / shared rules | `02-processes`, `01-business/rules`, or `01-business/policies` |
| Functionality details | `03-product/requirements` |
| Confirmed decision history | Owning business/product document or `01-business/governance` |
| Assumptions & unanswered questions | Stay in PBB unless durable uncertainty warrants canonical wave hypothesis, uncertainty signal, or blocker |
| UI prototypes & `read-ui-prototype` specs | `03-product/design/prototypes/<change-id>/<slug>/` (attachment without `memory` JSON: `README.md` structural spec + `index.html` + lightweight local assets) for any `run-upstream` prototype so it survives `docs/pbb/` loss; promote to `03-product/design/{DESIGN.md,EXPERIENCE.md}` (splitting into `DESIGN-<scope>.md` / `EXPERIENCE-<scope>.md` for scope-specific details or canonical `design-system/` records for cross-scope tokens/components, per [DOCUMENT-CONTRACT](DOCUMENT-CONTRACT.md#area-specific-ownership-rules)) only for reusable, validated UX baselines (preserve fidelity, behavior level, omissions, provisional/non-production status). |
| Traceability / coverage | Source evidence; do not mirror the full package |
| `scope-refinement` 001 problem space | Glossary, domain model, processes, rules |
| `scope-refinement` 002 context map | Bounded contexts, system landscape, shared integrations |
| `scope-refinement` 003 tactical design | `project-memory` after implementation evidence; shared strategic concepts/contracts in domain memory marked proposed when unapproved |
| `scope-refinement` 004 test scenarios | Validation references only (not proof of execution); technical scenarios stay in working/project memory |
| `project-memory` / runtime artifacts | Verified project relationships, implemented capability slices, state, and durable lessons; cite as `project_memory` evidence, never copy technical ontology or logs |

## One reconciliation pass

1. **Inventory & decompose:** Inventory source claims, decisions, and delivery evidence, distinguishing requirement, proposal, observation, and verified outcome. **Decompose compound rules into numbered atomic clauses (`R1`, `R2`, …)** so secondary sub-clauses (redirect-loop checks, unpublish bans, preview token gates) are never lost. Preserve exceptions, exclusions, authority, and revisions. Record/update consequential `knowledge` claims per [ontology rules](ONTOLOGY-RULES.md): approved intent as `requirement`, verified delivery as `observation`, assumptions and prototypes as `hypothesis`.
2. **Route & update in place:** Route each candidate to an existing canonical owner or justified new owner (disposition: `reuse`, `create`, `update`, `superseded`, `unresolved/conflicted`, or `not durable`). Keep strategy, glossary, and root status views domain-wide (`scopes: []`), and wire semantic `edges` from every `change` to its affected capabilities, rules, and requirements. Keep originals accessible without copying full documents. When a new wave or reopened change evolves an existing feature, update its capability, rule, flow, or UX baseline **in place**: place **active and incoming target clauses (`[Pending delivery: change:<id>]`) at the top** of `## KNOWLEDGE`, and move superseded baseline context into a brief subordinate note below.
3. **Reconcile conflicts conservatively:** Update only changed records; reconcile references, dependencies, and status. Never let a prototype or generated spec establish business authority or deployment. When confirmed sources conflict, preserve both and ask only when choice affects work (autonomous mode records the gap).
4. **Reconcile archival transitions:**
   - **Promote UX before prototype archival:** Before archiving any prototype under `03-product/design/prototypes/`, promote reusable validated UX baselines to `DESIGN.md`/`EXPERIENCE.md` (or scoped `DESIGN-<scope>.md`/`EXPERIENCE-<scope>.md` and `design-system/` records), record rejected patterns as `Excluded` when material, and record any remaining `active`/`retained`/`archived` prototypes in the owning change's `## PROTOTYPE HISTORY` per [STATE-RULES](STATE-RULES.md#prototype-archival-gate-and-removal-triggers).
   - **Archive** terminal (`delivered` or `cancelled`) changes once the [Archival Gate](STATE-RULES.md#continuity-buckets-and-archival) and [Prototype Archival Gate](STATE-RULES.md#prototype-archival-gate-and-removal-triggers) pass by moving `00-project-status/changes/<id>.md` to `00-project-status/changes/archived/<id>.md`.
   - **Reopen** an archived change when new scope revisits or modifies its feature/rules by moving `00-project-status/changes/archived/<id>.md` back to `00-project-status/changes/<id>.md` with its stable `id`, setting the resumed stage, preserving prior delivery history, and updating `roadmap.md` / `overview.md`. Restore archived prototypes from their recorded Git commit SHA when needed (with operator authorization).
5. **Curate, index & stop:** Curate `.digest.md` and rebuild affected indexes. Verify forward/reverse traceability (canonical claim to source; source obligation to owner or explicit exclusion/gap). Derive state from evidence and record next action without unsupported completion. Report partial coverage and stop.

For an existing repository: inventory, adopt existing owners without silent migration, plan missing metadata, and apply authorized changes incrementally. No-change reruns must leave files unchanged.

Apply [knowledge transitions](KNOWLEDGE-LIFECYCLE.md#transitions) when promoting, retiring or replacing canonical knowledge.
