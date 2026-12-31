# Promotion and reconciliation

`business-memory` owns persistent upstream memory (`00`–`05`), separating **transitory staging** in `00-project-status/` (`changes/`, `initiatives/`, `pbb/`, `architecture/`, `testing/`) from **living canonical truth** in `01`–`05` (plus status summaries `overview.md` and `roadmap.md`). `pbb-design` (caller directory or standalone `docs/pbb/`), `scope-refinement` (`docs/specs/`) and `run-downstream` (`docs/product/`) own project working documents.

## Boundaries and provenance

- **Progressive consolidation:** Promote grounded, durable business knowledge at reviewed upstream milestones without waiting for full upstream completion. Keep the checkpoint in the `change` record and detailed decisions, hypotheses and MVP synthesis in [initiative memory](INITIATIVE-MEMORY.md). Never create a standalone `MVP-CANVAS.md` or `docs/upstream/` folder.
- **Source hygiene:** Read only source artifacts relevant to the selected change. Preserve `PBB-Contract: 2`, its package layout, and record identities; never move or edit source artifacts.
- **Qualified sourcing:** Cite `repository@revision:<path>#<ID>` plus scope and evidence (bare `PBI01` is not globally unique). An upstream package uses `00-project-status/pbb/<change-id>/<pbb-id>/PBB.md`; downstream-origin features resolve PBI/source via `docs/product/DECISIONS.md` (which may record `docs/product/PBB.md` for inline or reset input). Preserve independently retrievable original sources and distinguish them from persisted copies; note whenever no immutable revision exists.
- **PROHIBITED:** Infer a business decision from code or runtime completion.

## Import a working package

Apply only to a progressive PBB revision, authorized standalone import or prototype publication. Require a selected `change:<id>` and the exact source directory from the producer or an explicitly supplied artifact. Never discover a package from a checkpoint on resume. A read-only operation reports the import gap.

Use `scripts/business_design.py` from this skill. All commands take `<business-root> change:<id> <pbb-id>` after the operation. Use `none` for standalone prototypes. Use a [managed operation](INITIATIVE-MEMORY.md#managed-operations) with `<op>/candidate.md` separate from `<op>/package/`.

### New prototype in place

1. Run `prepare-prototype <business-root> change:<id> [<expected-pbb-id>] --variant <slug> --behavior <static|scripted|functional>`. For functional work verify explicit approval and add `--authorization <decision-locator>`. Pass the intended PBB ID when a package is required. If missing, publish it first. The command resolves the active package, creates the operation and reserves the final directory. Never create another operation for this step.
2. Pass the returned `destination` unchanged to the generator. Require the exact README line `Behavior: <behavior>`, local HTML link, Structural Specification and a Markdown link to the returned `backlink` when present. Verify actual behavior against the chosen level. Static HTML must be script-free.
3. At the returned `candidate` path prepare the next attachment checkpoint. Preserve the initiative pointer, existing variants and unrelated phase state. Use the returned `readme` with chosen fidelity, behavior and `pending_review`. Run `finalize-prototype <business-root> change:<id> --work <returned-work>`. It takes the current fingerprint and checks the reservation baseline, behavior declarations, references and indexes. Apply Verify below. Keep failed registrations for recovery. Use export for revisions.

### Package publication and prototype revisions

1. **Prepare.** For new work or external import run `snapshot`. Use the fresh `<op>/package/` destination. For revisions or migration from the previous Business Design layout run `export ... --work <op>/package`. Retain the returned fingerprint. Keep exported inputs separate from fresh generation output. Preserve historical originals. Use the same ID on resume and require a distinct ID if another change owns it. Use `ui-prototype/<slug>/` for standalone working variants.
2. **Reconcile.** Apply the [state protocol](UPSTREAM-CHECKPOINT.md#parallel-changes-and-optimistic-reconciliation). Import the complete selected package with stable IDs, companions, source qualifiers, provisional material, decisions, unresolved items and supporting assets. Check historical locators and references beyond the script's inline Markdown, HTML and CSS links. Resolve missing dependencies or conflicting variants before publication. Apply the routing table only to eligible knowledge. For domain edits in the same milestone, verify the prior snapshot before those edits and refresh it only after reconciling the exact expected changes.
3. **Publish once.** Prepare one complete candidate change with the next checkpoint revision and verified Business Design locators per [upstream checkpoint rules](UPSTREAM-CHECKPOINT.md#upstream-checkpoint-and-milestones). Include the principal prototype and track additional variants in its history. Preserve the last valid references on failure. Run `publish ... --work <op>/package --candidate <op>/candidate.md --expect <fingerprint>`. A handled failure rolls back the attempted files. On interruption inspect affected paths against the source and previous revision before retrying. Never publish the working directory as a dependency.
4. **Verify.** Run `verify` and `memory_graph.py <business-root> --check --change change:<id>` on the selected checkout. Verify pinned revision availability separately through authorized VCS access. Only the business repository revision containing the imported files can establish shared availability. If the package is incomplete, report the affected phase and keep its handoff pending.
5. **Checkpoint only.** For milestones without attachment changes (including `M09` handoff recording), use `initiative_memory.py publish-checkpoint` ([initiative memory](INITIATIVE-MEMORY.md#cli)) or `reconcile-baseline` once. Persist objective, decisions, hypotheses, evidence, scope boundaries, participant perspectives, conflicts, open gaps and next action. Record consulted baseline snapshots for drift detection. Keep attachments separate from the change summary.

The CLI returns `{"status":"COMPLETED","fingerprint":"<hex>"}` or `{"status":"BLOCKED","reason":"<error>"}`. For orchestrated publication return the following JSON with string arrays, using null for unavailable values. Do NOT output conversational text.

```json
{"status":"COMPLETED|BLOCKED|FAILED","change_id":"change:<id>","revision":null,"artifact":null,"prototype":null,"fingerprint":null,"gaps":[],"affected_phases":[],"next_action":null}
```

Use an integer for a published revision and strings for populated locators, fingerprint and next action. Return the verified state even when a requested advance is blocked.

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
| UI prototypes & `read-ui-prototype` specs | `03-product/design/prototypes/<change-id>/<slug>/` (attachment without `memory` JSON: `README.md` structural spec + `index.html` + lightweight local assets) for any `run-upstream` prototype; promote to `03-product/design/{DESIGN.md,EXPERIENCE.md}` (splitting into `DESIGN-<scope>.md` / `EXPERIENCE-<scope>.md` for scope-specific details or canonical `design-system/` records for cross-scope tokens/components, per [DOCUMENT-CONTRACT](DOCUMENT-CONTRACT.md#area-specific-ownership-rules)) only for reusable, validated UX baselines (preserve fidelity, behavior level, omissions, provisional/non-production status). |
| Traceability / coverage | Evidence in the imported package. Cite the relevant IDs from canonical records. |
| `scope-refinement` 001 problem space | Glossary, domain model, processes, rules |
| `scope-refinement` 002 context map | Bounded contexts, system landscape, shared integrations |
| `scope-refinement` 003 tactical design | `project-memory` after implementation evidence; shared strategic concepts/contracts in domain memory marked proposed when unapproved |
| `scope-refinement` 004 test scenarios | Validation references only (not proof of execution); technical scenarios stay in working/project memory |
| `00-project-status/architecture/<change-id>/ARCHITECTURE.md` | Living `04-architecture/` (`domain-model/` for canonical entities/attributes/enums/PII/ownership, `contracts/{apis,events,data}/` for shared exchange contracts, `system-landscape/`, `decisions/`, `bounded-contexts/`) once approved and grounded; service-specific physical schemas, internal endpoints, and single-service decisions go to `project-memory` (`docs/adr/DATABASE.md`, `docs/adr/API-DESIGN.md`, `docs/adr/ARCHITECTURE.md`). Keep working attachment read-only and marked `consolidated` with links to canonical owners. |
| `00-project-status/testing/<change-id>/TEST-PLAN.md` | Validated durable acceptance/regression scenarios → living `03-product/testing/<scope>.md` (`Active` / `Superseded`, never archived, indexed by Scope Graph); validation summary and qualified evidence → `00-project-status/changes/<id>.md` (`## DELIVERY PROGRESS` / `## EVIDENCE`). Raw logs/dumps/screenshots stay outside Business Memory. Keep attachment read-only after archival. |
| `project-memory` / runtime artifacts | Verified project relationships, implemented capability slices, state, and durable lessons; cite as `project_memory` evidence, never copy technical ontology or logs |

## One reconciliation pass

1. **Inventory & decompose:** Inventory source claims, decisions, and delivery evidence, distinguishing requirement, proposal, observation, and verified outcome. **Decompose compound rules into numbered atomic clauses (`R1`, `R2`, …)** so secondary sub-clauses (redirect-loop checks, unpublish bans, preview token gates) are never lost. Preserve exceptions, exclusions, authority, and revisions. Record/update consequential `knowledge` claims per [ontology rules](ONTOLOGY-RULES.md): approved intent as `requirement`, verified delivery as `observation`, assumptions and prototypes as `hypothesis`.
2. **Route & update in place:** Evaluate every applicable canonical area from the routing table above (`01-business/{strategy,capabilities,rules,glossary}/`, `02-processes/`, `03-product/{product-briefs,user-journeys,requirements,testing,design}/`, `04-architecture/{system-landscape,domain-model,contracts,decisions}/`, `00-project-status/{overview,roadmap}.md`) and assign an explicit disposition (`reuse`, `create`, `update`, `superseded`, `unresolved/conflicted`, or `not_applicable (<reason>)`) — never silently omit applicable areas. When an initiative introduces a distinct subdomain or pivots away from its initial anchor, create a dedicated canonical capability/rule or scope instead of piling unrelated domains into one legacy record. Keep strategy, glossary, and root status views domain-wide (`scopes: []`), and wire semantic `edges` from every `change` to its affected capabilities, rules, and requirements. Keep imported sources accessible and cite them from canonical knowledge records. When a new wave or reopened change evolves an existing feature, update its capability, rule, flow, or UX baseline **in place**: place **active and incoming target clauses (`[Pending delivery: change:<id>]`) at the top** of `## KNOWLEDGE`, and move superseded baseline context into a brief subordinate note below.
3. **Reconcile conflicts conservatively:** Update only changed records; reconcile references, dependencies, and status. Never let a prototype or generated spec establish business authority or deployment. When confirmed sources conflict, preserve both and ask only when choice affects work (autonomous mode records the gap).
4. **Reconcile archival transitions:**
   - **Promote UX before prototype archival:** Before archiving any prototype under `03-product/design/prototypes/`, promote reusable validated UX baselines to `DESIGN.md`/`EXPERIENCE.md` (or scoped `DESIGN-<scope>.md`/`EXPERIENCE-<scope>.md` and `design-system/` records), record rejected patterns as `Excluded` when material, and record any remaining `active`/`retained`/`archived` prototypes in the owning change's `## PROTOTYPE HISTORY` per [CHANGE-LIFECYCLE](CHANGE-LIFECYCLE.md#prototype-archival-gate-and-removal-triggers).
   - **Archive** terminal (`delivered` or `cancelled`) changes once the [Archival Gate](CHANGE-LIFECYCLE.md#continuity-buckets-and-archival) and [Prototype Archival Gate](CHANGE-LIFECYCLE.md#prototype-archival-gate-and-removal-triggers) pass by moving `00-project-status/changes/<id>.md` to `00-project-status/changes/archived/<id>.md`.
   - **Reopen** an archived change when new scope revisits or modifies its feature/rules by moving `00-project-status/changes/archived/<id>.md` back to `00-project-status/changes/<id>.md` with its stable `id`, setting the resumed stage, preserving prior delivery history, and updating `roadmap.md` / `overview.md`. Restore archived prototypes from their recorded Git commit SHA when needed (with operator authorization).
5. **Curate, index & stop:** Curate `.digest.md` and rebuild affected indexes. Verify forward/reverse traceability (canonical claim to source; source obligation to owner or explicit exclusion/gap). Derive state from evidence and record next action without unsupported completion. Report partial coverage and stop.

For an existing repository: inventory, adopt existing owners without silent migration, plan missing metadata, and apply authorized changes incrementally. No-change reruns must leave files unchanged.

Apply [knowledge transitions](KNOWLEDGE-LIFECYCLE.md#transitions) when promoting, retiring or replacing canonical knowledge.
