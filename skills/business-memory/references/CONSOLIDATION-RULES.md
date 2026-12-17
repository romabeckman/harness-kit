# Promotion and reconciliation

`business-memory` is the persistent upstream memory; `pbb-design` (`docs/pbb/`), `ui-prototype` / `read-ui-prototype`, `scope-refinement` (`docs/specs/`) and `run-downstream` (`docs/product/`) act as short-term working memory inside a project's `docs/` folder, orchestrated interactively by `run-upstream` via the owning `change` record's `## UPSTREAM CHECKPOINT` ([state rules](STATE-RULES.md#upstream-checkpoint-and-milestones)). Consolidate durable business knowledge progressively at reviewed upstream milestones without waiting for full upstream completion, while keeping working hypotheses, unapproved proposals, session checkpoints, and initiative-specific MVP synthesis notes in the `change` record (never in a standalone `MVP-CANVAS.md` or `docs/upstream/` folder). Read only source artifacts relevant to the selected change. Preserve the PBB contract v2, its package layout and record identities. Do not move or edit source artifacts. Use the actual qualified source `repository@revision:<path>#<ID>` plus scope and evidence; bare PBI01 is not globally unique. A normal package uses `docs/pbb/<package>/PBB.md`. When starting from a downstream feature, resolve the PBI and source path via `docs/product/DECISIONS.md`; the recorded path may be `docs/product/PBB.md` for inline or reset input. Preserve the original qualified source if independently retrievable and distinguish it from any persisted copy. Where no immutable revision is available, say so. Do not infer a business decision from code or runtime completion.

| Working-memory source | Canonical destination when durable and grounded |
| --- | --- |
| PBB Product / intent / boundaries | `01-business/strategy` (Product Vision and `Is / Is Not / Does / Does Not` guardrails) |
| Problems, personas | `03-product/product-briefs` (only reusable domain facts) |
| Expectations | `01-business/requirements` or `03-product/requirements`, according to ownership |
| Functionalities / outcomes | `01-business/capabilities` (living capability anchor: operational, in-progress and pending slices) and `03-product/requirements` |
| PBIs / delivery rank / readiness | `00-project-status/changes` and `00-project-status/roadmap.md` waves (qualified references, current state, Business/UX/Technical uncertainties, selected scope) |
| Flows / shared rules | `02-processes`, `01-business/rules` or `policies` |
| Functionality details | `03-product/requirements` |
| Confirmed decision history | Owning business/product document or `01-business/governance` |
| Assumptions and unanswered questions | Remain in PBB unless durable uncertainty warrants explicit canonical wave hypothesis, uncertainty signal or blocker |
| UI prototypes & `read-ui-prototype` specs | `03-product/design` (`DESIGN.md`, `EXPERIENCE.md`, `prototypes/`) only for reusable, validated UX baselines; preserve fidelity, behavior level, omissions and provisional status (exploratory variants stay in `docs/pbb/<package>/ui-prototype/`) |
| Traceability / coverage | Source evidence; do not mirror the full package |
| scope-refinement 001 problem space | Glossary, domain model, processes, rules |
| scope-refinement 002 context map | Bounded contexts, system landscape, shared integrations |
| 003 tactical design | `project-memory` after implementation evidence; only shared strategic concepts/contracts in domain memory, marked proposed when not approved |
| 004 test scenarios | Validation references, not proof of execution; technical scenarios stay in working/project memory |
| project-memory / runtime artifacts | Verified project relationships, implemented capability slices, state and durable lessons; cite project claims as `project_memory` evidence, never copy technical ontology or logs |

## One reconciliation pass

1. Inventory source claims, decisions and relevant delivery evidence. Distinguish requirement, proposal, observation and verified outcome. **Decompose compound business rules into numbered atomic clauses (`R1`, `R2`, …)** so secondary sub-clauses (such as redirect-loop checks, unpublish bans, or preview token gates) are never lost during summarization. Preserve exceptions, exclusions, authority and revisions. For consequential clauses, record or update `knowledge` claims per [ontology rules](ONTOLOGY-RULES.md): approved intent as `requirement`, verified delivery as `observation`, assumptions and prototypes as `hypothesis`.
2. Route each candidate to an existing canonical owner or a justified new owner. Keep strategy, glossary and root status views domain-wide (`scopes: []`), and wire semantic `edges` from every `change` record to its affected capabilities, rules and requirements. Disposition: reuse, create, update, superseded, unresolved/conflicted, or not durable. Keep original source accessible and avoid copying entire documents. When a new wave or reopened change evolves an existing feature, update its canonical capability, rule, flow or UX baseline **in place**: place **active and incoming target clauses (`[Pending delivery: change:<id>]`) at the top** of `## KNOWLEDGE`, and move superseded baseline context into a brief subordinate note below rather than burying new obligations under old prose.
3. Update only changed records; reconcile references, dependencies and status. A prototype or generated specification cannot establish business authority or actual deployment. If confirmed sources conflict, preserve both and ask only when the choice affects work; autonomous mode records the gap.
4. Reconcile archival transitions:
   - **Archive** terminal (`delivered` or `cancelled`) changes once they satisfy the [Archival Gate](STATE-RULES.md#continuity-buckets-and-archival) by moving `00-project-status/changes/<id>.md` to `00-project-status/changes/archived/<id>.md`.
   - **Reopen** an archived change when new scope modifies or resumes its feature/rules (such as revising an operational coupon rule) by moving `00-project-status/changes/archived/<id>.md` back to `00-project-status/changes/<id>.md` with its stable `id`, setting the resumed stage, preserving prior delivery history, and updating `roadmap.md` / `overview.md`.
5. Curate digest and rebuild affected indexes. Verify forward/reverse traceability (canonical claim to source and source obligation to owner or explicit exclusion/gap). Check state from evidence and next action; no unsupported completion. Report partial coverage and stop.

Use the same approach for an existing repository: inventory, adopt existing owners without silent migration, plan missing metadata, and apply authorized changes incrementally. No-change reruns must leave files unchanged.
