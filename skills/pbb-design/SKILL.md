---
name: pbb-design
description: >
  Designs a Product Backlog using the Product Backlog Building (PBB)
  methodology from scope, evidence and decision history. Produces a standalone
  backlog or a linked package, with UI prototypes when needed for discovery.
  Use for PBB authoring and revision, never for initiative orchestration or implementation.
---

# PBB Design

Transform an initial product or feature scope into a traceable `PBB-Contract: 2` Product Backlog using Product Backlog Building (PBB). Preserve supplied technical context and integrations in flows; leave new architecture and implementation decisions to technical refinement.

## Mode and execution scope

For an explicit visual Canvas, user story or ARO request, apply [derived views](references/views.md). A view-only request skips authoring and publication.

Resolve mode and slice before reading or writing records. Standalone is the default, including existing callers without an invocation override. With explicit `invocation=Orchestrated`, forward invocation and interaction mode to nested calls. Return interactive questions to the caller instead of contacting the participant. Resume the same slice with the returned disposition. Preserve Autonomous gap handling.

| Mode | Trigger | PBB mapping |
| --- | --- | --- |
| **Interactive** (default) | Standalone or interactive caller | Present the phase question with its suggestion, rationale and affected scope. Let the person accept, replace, defer or mark unknown. Keep each disposition in its own decision record. |
| **Autonomous** | Invoked by `run-downstream` or explicit autonomous context | Continue without prompts. Map proposed answers and rationale to provisional or unresolved records, preserving any prior human decision. |

### Incremental slices and resume

Run Steps 1–9 end-to-end by default when invoked standalone without a stage selector. For targeted requests, run only the requested slice while keeping the resolved `PBB.md` valid under `PBB-Contract: 2`:

| Slice | Active steps | Required behavior |
| --- | --- | --- |
| `full` (default) | Steps 1–9 | Complete discovery, backlog decomposition, traceability, gap review, and UI prototype assessment. |
| `discovery` | Steps 1–3, 8 | Author/update `1. Product`, `2. Problems`, `3. Expectations`, `8. Assumptions`, `9. Open Questions`. Apply the [incremental structure](references/output-contract.md#structure) to remaining sections. |
| `personas` | Steps 4, 8 (+ `flows/`) | Reuse grounded `Product`, `Problems`, `Expectations`; author/revise `4. Personas` (`PE01…`) and warranted `flows/FLxx.md`. |
| `design` | Steps 5–8 (+ companions) | Author/revise `5. Functionalities` (`FN01…`), `6. Product Backlog` (`PBI01…`), `7. Traceability`, and warranted `rules.md`, `details/FNxx.md`, `decisions.md`, `coverage.md`. |
| `sequencing` | Step 6 (ranking), 7–8 | Update `Delivery rank`, `Priority status`, `Priority reason`, and affected `Decision refs` / `Refinement state` without rewriting unrelated behavior. |
| `prototype` | Step 9 (+ Steps 7–8 if findings change behavior) | Assess or run UI prototyping (`ui-prototype` / `read-ui-prototype`) against existing PBB or upstream context, or record explicit waiver/disposition. |
| `selective-review` | Targeted records + Steps 7–8 | Revise/audit specified records or companions (`PBIxx`, `FNxx`, `FLxx`, `rules.md`, `Qxx`) and re-verify bidirectional traceability on affected items without disturbing independent verified records. |

- **Resume invariant:** When resuming a resolved working package, load `PBB.md` and only relevant companions; preserve all assigned IDs, retired `Origin` history, and `Answered by` provenance. If an existing package is inaccessible on disk, stop file edits and report `unavailable` rather than reconstructing IDs from summary.

For `slice=materialize`, project the current canvas without executing phases. Apply the [incremental structure](references/output-contract.md#structure) to early revisions. Validate only populated records and their required links. Require a reconciled retrieval, explicit package ID and fresh destination. Apply [initiative materialization](scripts/README.md#initiative-materialization) and the publication gate. Preserve supplied history and reviewed assets. Include the source revision in `evidence`. Return missing mappings as `BLOCKED` with affected IDs, never repeat discovery or generate prototypes.

## Input and grounding

- **Primary scope:** Use supplied product/feature scope, project context, and decision history; tie every material claim to evidence or mark it unknown/provisional.
- **Supplied context:** Accept provided guardrails, capabilities, evidence, UX baselines and decision history as inputs. Preserve source authority and surface contradictions. Do not infer a business root, start a memory session or write initiative state.
- **Project context:** If relevant, use `docs/.digest.md` → `docs/.graph.json` → matching `must_read` and conditional `optional[]` records (including `docs/business/intent.md` and relevant learning proposals). Consult targeted ADRs or source only for unresolved details. Missing optional records neither block nor reduce quality. Treat proposed learning as unapproved.
- **Technical context:** Consult supplied technical context or existing docs/code as needed to verify; record sources and separate established constraints from suggestions or unknowns. Preserve supplied commands, schemas, data models, diagrams, and technical artifacts in original notation when available; mark redacted secrets and flag unavailable sources or conflicting versions.
  - **PROHIBITED:** Introduce a stack, architecture, or implementation plan to fill gaps.

## Discovery and design process

Consume the [phase contract](../run-upstream/references/phase-contract.md) and only the phase files selected below, relative to this skill. Do not invoke the upstream entrypoint, bootstrap, milestones or handoff. Check selected references and the [output contract](references/output-contract.md) before editing. If unavailable, STOP and report `BLOCKED` with missing paths. Never substitute a full pipeline.

| PBB steps | Shared procedure | Document mapping |
| --- | --- | --- |
| 1–3 · Understand product, identify problems and expectations | [01 Discovery](../run-upstream/references/phases/01-discovery.md), [02 Vision](../run-upstream/references/phases/02-vision.md) only for unclear boundaries | Product and complexity caption, sources, PR and EX records |
| 4 · Identify personas | [03 Personas](../run-upstream/references/phases/03-personas.md) | PE records and relevant journeys |
| 5–6 · Identify functionalities and generate PBIs | [04 Design](../run-upstream/references/phases/04-design.md) | FN and PBI blocks, rules, dependencies, acceptance and details |
| 6 · Rank | [05 Assessment](../run-upstream/references/phases/05-assessment.md) only for material feasibility, risk or priority questions, then [06 Sequencing](../run-upstream/references/phases/06-sequencing.md) | Journey step, rank, priority status and rationale. Ranking-only slices skip decomposition. |
| 7–8 · Validate traceability and review gaps | [08 Synthesis](../run-upstream/references/phases/08-synthesis.md) scoped to the requested records | Derive traceability from PBIs. Apply A and Q records, reciprocal references, evidence and readiness deltas. |
| 9 · Assess prototypes | [07 Prototyping](../run-upstream/references/phases/07-prototyping.md) | Apply the [prototype package contract](references/output-contract.md#prototype-packaging). |

1. Pass scope, relevant existing records, supplied evidence, prior decisions, mode and allowed destination. For `selective-review`, select the owning procedure by affected subject. Never regenerate a prototype merely because a PBI changed.
2. Resolve local references to stable package IDs. Preserve qualifications, contradictory evidence, omissions and exact human answers. Apply returned changes only within the slice and affected links. Existing facts satisfy prerequisites without rerunning previous phases.
3. Adapt a phase question through the active mode, then resume the same procedure. Track partial results separately from completed work. On blocking input or failure preserve the last valid package and report affected IDs, gaps and next action. Use the public handoff below, never expose internal phase envelopes.
4. If Step 9 findings change behavior, revisit the owning procedure and Steps 7–8 for the affected records. Keep unresolved feedback visible. Do not repeat generation without a new review need.

## Output location

Resolve the caller's explicit directory first, including SDK reservations. Use only that directory for output. Without a destination, default standalone work to `docs/pbb/{unique-id}/` relative to the working root. For orchestrated work without a destination return `BLOCKED`. Keep `PBB.md` and companions together. Use `{unique-id}` of at most 20 characters including hyphens.

Use caller-supplied `{unique-id}` verbatim; otherwise:
1. Check only the resolved directory or standalone default: when revising the same backlog, reuse its directory name even if its title changed.
2. For a new backlog, take a short name from the feature/objective (product name if product-wide): lowercase ASCII, strip accents, collapse runs of spaces/punctuation to `-`, keep `a-z0-9-`, trim leading/trailing `-`, truncate at word boundary `<= 20` chars, trim trailing `-`.
3. On collision with a different backlog, add a scope qualifier (e.g., `course-catalog-app`) or numeric suffix starting `-2`, shortening base so `{unique-id}` stays `<= 20` chars; verify unused before creating.

## Document layout

Apply the [layout and companion ownership table](references/output-contract.md#package-layout-and-companion-ownership) before drafting. Classify scope and reassess complexity as evidence changes. Consult matching references even when embedding their content inline.

- **Existing & legacy backlogs:** Preserve IDs and decision history. Reuse legacy backlogs by section headings; convert only when requested, preserving unknowns; treat external legacy docs as input, save revised output in the resolved directory, and validate before publishing.

## Validation and handoff

Apply the [publication gate](references/output-contract.md#completeness-and-publication-gate). Preserve the SDK-reserved destination and original scope placeholder when requested. Caller-specific response constraints take precedence over the standalone summary.

### Structured Return Summary (Orchestrator & Caller Handoff)

For `invocation=Orchestrated`, return the following JSON. Do NOT output conversational text. Use string arrays for IDs, paths and findings. Set missing scalars to null. `prototype` holds the [generator result](../ui-prototype/SKILL.md#orchestrated-generation) when applicable. Return `BLOCKED` with one question when participant input is essential.

```json
{"status":"COMPLETED|BLOCKED|FAILED","pbb_id":null,"slice":null,"complexity":null,"entry":null,"companions":[],"created":[],"updated":[],"retired":[],"ready_for_refinement":[],"needs_clarification":[],"decisions":[],"hypotheses":[],"evidence":[],"gaps":[],"prototype":null,"question":null}
```

For Standalone calls return the following summary:
- **Package identity & slice:** `pbb_id` (`<= 20` chars), executed slice (`full` | `discovery` | `personas` | `design` | `sequencing` | `prototype` | `selective-review` | `materialize`), complexity (`Low` | `Medium` | `High`), resolved working entry path, and touched companions.
- **Record & readiness delta:** created, updated, and retired (`Origin`) IDs; PBIs in `ready_for_refinement` vs. `needs_clarification`; priority states (`confirmed`, `proposed`, `pending`).
- **Decisions, hypotheses & evidence:** human-validated `Qxx` answers eligible for consolidation, provisional/`Axx` hypotheses, unresolved/deferred `Qxx` categorized by **Business / UX / Technical** impact, and qualified `Sxx` locators.
- **Prototype disposition:** `not_needed` / `waived` (justification), `reused_evidence` (locator), `generated` (working entry path, `fidelity`, `behavior`, `review_status`), or `deferred` (next action).
