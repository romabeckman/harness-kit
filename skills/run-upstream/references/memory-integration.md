# Business Memory Integration

`run-upstream` delegates all domain retrieval, canonical formatting, ontology validation, and index maintenance to `business-memory` ([SKILL.md](../../business-memory/SKILL.md)). Resolve `MEMORY_GRAPH` as `skills/business-memory/scripts/memory_graph.py`.

## CLI operations used by `run-upstream`

```bash
# 1. Unknown scope catalog or keyword lookup (never scan directories recursively)
python "<MEMORY_GRAPH>" "<business-root>" --retrieve
python "<MEMORY_GRAPH>" "<business-root>" --find <term> [<term>...]

# 2. Scoped bootstrap retrieval (returns baseline_fingerprint, guardrails, must_read, changes)
python "<MEMORY_GRAPH>" "<business-root>" --retrieve --scope <scope>

# 3. Initiative resumption & concurrent-change overlap check
python "<MEMORY_GRAPH>" "<business-root>" --retrieve --change <change-id>

# 4. Impact detection before modifying or reconciling canonical domain records
python "<MEMORY_GRAPH>" "<business-root>" --retrieve --impact <record-id> [<record-id>...]

# 5. Pre-write optimistic concurrency check (before overwriting edited files)
python "<MEMORY_GRAPH>" "<business-root>" --check --expect <id>=<read-16-hex-fingerprint> [...]

# 6. Post-write index rebuild & structural verification
python "<MEMORY_GRAPH>" "<business-root>" --write --expect <id>=<written-16-hex-fingerprint> [...]
python "<MEMORY_GRAPH>" "<business-root>" --check
```

## Change record layout with `UPSTREAM CHECKPOINT`

Keep the v1 `memory` JSON block strictly limited to `id`, `type`, `scopes`, `state`, `blocked`, `projects`, `priority`, `edges`, and optional `tags`/`routing`. Place `## UPSTREAM CHECKPOINT` inside `00-project-status/changes/<id>.md` alongside the required `change` H2 sections (`OBJECTIVE`, `CURRENT STATE`, `TRACEABILITY`, `DELIVERY PROGRESS`, `NEXT ACTION`, `BLOCKERS`, `EVIDENCE`, `HISTORY`):

```markdown
## UPSTREAM CHECKPOINT

- Mode: discovery
- Scope: checkout
- Current phase: discovery
- Baseline revision: a1b2c3d4e5f60718
- Last reconciled revision: a1b2c3d4e5f60718
- Latest milestone: M01 (partial)
- Checkpoint revision: 2
- PBB ID: checkout-fast
- Artifact: product-design-repo@9f8e7d6:docs/pbb/checkout-fast/PBB.md
- Artifact availability: shared
- Consolidation: pending
- Sync: synced
- Baseline snapshots: strategy:vision=1122334455667788, rule:checkout-policy=8877665544332211

| Phase | Status | Notes |
| --- | --- | --- |
| Discovery | in_progress | Problem framing confirmed; fraud exception open |
| Vision | pending | |
| Personas | pending | |
| Design | pending | |
| Assessment | pending | |
| Sequencing | pending | |
| Prototyping | pending | |
| Synthesis | pending | |
| Handoff | pending | |
```

### Cross-session semantic synthesis rule

To let a different participant or machine resume without relying on private chat history or local-only files:

- Summarize confirmed objective, scope boundaries, quality trade-offs, accepted decisions (with source/decision IDs), active hypotheses, parked off-phase ideas (`### Parking Lot`), perspective coverage (which canonical roles—e.g., Business, UX, Technical—validated vs. remain unrepresented), open questions, and concrete next question/action across `## OBJECTIVE`, `## CURRENT STATE`, `## NEXT ACTION`, `## BLOCKERS`, `## EVIDENCE`, and `## HISTORY`.
- **REQUIRED (`M01` / `M04`):** Populate `- Baseline snapshots: <record-id>=<16-hex-fingerprint>, ...` in `## UPSTREAM CHECKPOINT` using the live 16-hex fingerprints returned by `--retrieve` (`global_guardrails`, `must_read`, and consulted `optional_read`) so subsequent cold resumes detect `drifted_records` automatically.
- Do **not** dump full PBB tables, raw HTML prototypes, or dialogue logs into the `change` record.
- Measure whole-file normalized LF Unicode length before writing: `<= 20,000` characters for any canonical Markdown record and `<= 5,000` characters (`< 60` lines) for `.digest.md`, obeying `business-memory` `WRITING RULES`.

## Progressive consolidation routing (`01`–`05` and status views)

Promote durable, human-validated knowledge progressively at milestones without treating target future behavior as currently operational:

| Upstream output | Canonical `business-memory` owner | Authority & status rule |
| --- | --- | --- |
| Product/change vision, `Is / Is Not / Does / Does Not` & quality trade-offs | `01-business/strategy/<doc>.md` (`scopes: []`) | Promote only human-reviewed guardrails and non-functional trade-offs; keep unapproved drafts in the `change`. |
| Reusable domain problems & actor profiles | `03-product/product-briefs/<doc>.md` | Reusable domain facts only; initiative-specific framing stays in PBB/`change`. |
| Business & product expectations/outcomes | `01-business/requirements/` or `03-product/requirements/` | Numbered atomic obligations (`R1`, `R2`, …); mark incoming clauses `[Pending delivery: change:<id>]`. |
| Capabilities & feature evolution | `01-business/capabilities/<capability>.md` | Update living capability in place, separating operational slices from in-progress/pending slices. |
| Business flows & process handoffs | `02-processes/<scope>/<flow>.md` | Durable domain flows only, never service-internal code details. |
| Business rules, policies & governance decisions | `01-business/rules/`, `policies/`, `governance/` | Decompose compound rules into top-first atomic clauses (`R1…`); cite `knowledge` `claim:*` IDs per ontology rules (`requirement` needs `request`/`specification`/`decision` evidence; unapproved assumptions stay `hypothesis` with `status: "unresolved"` and concrete `gap`). |
| UI prototypes & validated UX baselines | `03-product/design/prototypes/<change-id>/<slug>/` (attachments without `memory` JSON) and `03-product/design/` (`DESIGN.md`, `EXPERIENCE.md`, or `DESIGN-<scope>.md` / `EXPERIENCE-<scope>.md` when scoped) | Persist any `run-upstream` prototype (`README.md` spec + `index.html` + lightweight local assets, preserving `change:<id>`, fidelity, behavior level, `review_status`, omissions, and non-production status) under `03-product/design/prototypes/<change-id>/<slug>/` so it survives `docs/pbb/` loss. Promote reusable UX baselines to `DESIGN.md`/`EXPERIENCE.md` (or scoped `DESIGN-<scope>.md`/`EXPERIENCE-<scope>.md` per `DOCUMENT-CONTRACT`) only when human-approved. |
| MVP & wave sequencing | `00-project-status/roadmap.md` (`scopes: []`) + `change` | Update Wave Sequencer (`Wave 1 — MVP`, `Wave 2…`, `Deferred`) only when sequencing is approved; never create `MVP-CANVAS.md`. |
| Cross-change risks & dependencies | `00-project-status/risks.md`, `dependencies.md` | Link owning `change:*` and `capability:*` IDs without duplicating ledgers. |

- **Consolidation parity & area coverage:** Promote reusable problem briefs, personas, journeys, and requirements into `03-product/` per [semantic ownership](../../business-memory/references/DISCOVERY.md) and reusable domain flows into `02-processes/<scope>/` whenever approved during `01`/`03`/`04`, rather than leaving them solely in `docs/pbb/` or `01-business/`. Whenever phases transition to `stale`, align `## CURRENT STATE` and `00-project-status/{overview,roadmap}.md` with `UPSTREAM CHECKPOINT` in the same consolidation pass.
