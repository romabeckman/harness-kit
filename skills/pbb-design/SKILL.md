---
name: pbb-design
description: >
  Designs a Product Backlog using the Product Backlog Building (PBB)
  methodology from scope, evidence and decision history. Produces a standalone
  backlog or a linked package, with UI prototypes when needed for discovery.
---

# PBB Design

Transform an initial product or feature scope into a traceable `PBB-Contract: 2` Product Backlog using Product Backlog Building (PBB). Preserve supplied technical context and integrations in flows; leave new architecture and implementation decisions to technical refinement.

## Mode and execution scope

Resolve mode and slice before reading or writing records. Standalone is the default, including existing callers without an invocation override. With explicit `invocation=Orchestrated`, forward invocation and interaction mode to nested calls. Return interactive questions to the caller instead of contacting the participant. Resume the same slice with the returned disposition. Preserve Autonomous gap handling.

| Mode | Trigger | Question & gap handling |
| --- | --- | --- |
| **Interactive** (default) | Standalone or interactive caller | Ask **one material question at a time** with suggested answer, rationale, and affected scope. Let the person accept, replace, defer, or mark unknown; preserve their exact wording and original suggestion. Finalize after each question has a disposition. |
| **Autonomous** | Invoked by `run-downstream` or explicit autonomous context | Continue without prompts. For each new material gap, record suggested answer and rationale; use provisionally only when supported, otherwise preserve unresolved state when ungrounded or conflicting. A model suggestion **never** confirms a business decision. |

- **REQUIRED (both modes):** Consult existing answers before asking or inferring; preserve prior human answers, deferrals, and unknowns entry by entry. Apply explicit human decisions to affected records even when replacing a prior decision or contradicting a suggestion, and record which decision it revises.

### Incremental slices and resume

Run Steps 1–9 end-to-end by default when invoked standalone without a stage selector. For incremental calls (`run-upstream` or targeted request), run only the requested slice while keeping `docs/pbb/{unique-id}/PBB.md` valid under `PBB-Contract: 2`:

| Slice | Active steps | Required behavior |
| --- | --- | --- |
| `full` (default) | Steps 1–9 | Complete discovery, backlog decomposition, traceability, gap review, and UI prototype assessment. |
| `discovery` | Steps 1–3, 8 | Author/update `1. Product`, `2. Problems`, `3. Expectations`, `8. Assumptions`, `9. Open Questions`. Keep unelaborated sections (`4`–`7`) present with `[]` bodies (and header-only `Traceability` table) — never invent placeholder personas or PBIs. |
| `personas` | Steps 4, 8 (+ `flows/`) | Reuse grounded `Product`, `Problems`, `Expectations`; author/revise `4. Personas` (`PE01…`) and warranted `flows/FLxx.md`. |
| `design` | Steps 5–8 (+ companions) | Author/revise `5. Functionalities` (`FN01…`), `6. Product Backlog` (`PBI01…`), `7. Traceability`, and warranted `rules.md`, `details/FNxx.md`, `decisions.md`, `coverage.md`. |
| `sequencing` | Step 6 (ranking), 7–8 | Update `Delivery rank`, `Priority status`, `Priority reason`, and affected `Decision refs` / `Refinement state` without rewriting unrelated behavior. |
| `prototype` | Step 9 (+ Steps 7–8 if findings change behavior) | Assess or run UI prototyping (`ui-prototype` / `read-ui-prototype`) against existing PBB or upstream context, or record explicit waiver/disposition. |
| `selective-review` | Targeted records + Steps 7–8 | Revise/audit specified records or companions (`PBIxx`, `FNxx`, `FLxx`, `rules.md`, `Qxx`) and re-verify bidirectional traceability on affected items without disturbing independent verified records. |

- **Resume invariant:** When resuming `docs/pbb/{unique-id}/` (or explicit `{unique-id}` from `run-upstream`), load `PBB.md` and only relevant companions; preserve all assigned IDs, retired `Origin` history, and `Answered by` provenance. If an existing package is inaccessible on disk, stop file edits and report `unavailable` rather than reconstructing IDs from summary.

## Input and grounding

- **Primary scope:** Use supplied product/feature scope, project context, and decision history; tie every material claim to evidence or mark it unknown/provisional.
- **Upstream `business-memory`:** When given a `business-memory retrieve` packet (or `run-upstream` context with `change:<id>`, vision guardrails, and prior decisions), apply its canonical rules, living capabilities, UX baselines (`03-product/design/`), decisions, qualified sources, and evidence gaps before asking discovery questions. If given only an authorized domain-repository root, run `business-memory retrieve` read-only for the scope.
  - **PROHIBITED:** Infer or edit a business root. The caller owns persistence into business-memory. Keep business authority separate from implementation evidence and surface contradictions.
- **Project context:** When refining an existing project, read `docs/business/intent.md` if present; read other business docs only when they inform boundaries or priorities via `docs/.graph.json` or `docs/business/`. Also check `docs/harness-history/learning/proposals/*.md` with `status: proposed` as unapproved candidate inputs—surface relevant proposals to the participant/operator to accept, defer, or reject (never auto-approve).
- **Technical context:** Consult supplied technical context or existing docs/code as needed to verify; record sources and separate established constraints from suggestions or unknowns. Preserve supplied commands, schemas, data models, diagrams, and technical artifacts in original notation when available; mark redacted secrets and flag unavailable sources or conflicting versions.
  - **PROHIBITED:** Introduce a stack, architecture, or implementation plan to fill gaps.

## Discovery and design process

### 1. Understand the product
- **REQUIRED (before summarizing):** Inventory material statements from initial scope, attachments, conversation, and later corrections. Split compound answers into individual obligations; preserve source locators, exact qualifications, examples, exclusions, and direction changes. Link short/letter answers to the option text shown in that turn. Separate accepted behavior from incidental examples, proposed defaults, and implementation suggestions. **PROHIBITED:** reconstruct a quote.
- Extract product name (or temporary name), intention, included scope, boundaries, motivation, AS-IS, TO-BE, objectives, and material constraints. Catalogue supporting excerpts (`Sxx`); a capability can be confirmed while its cause or benefit stays uncertain.
- Classify complexity via [the output contract](references/output-contract.md) and store level + short rationale in Product's supplemental caption. Reassess when discovery reveals critical integration, dependency, uncertainty, or cross-cutting concern (`unknown` never proves simplicity). Consult each responsibility's reference even when embedding into `PBB.md`; separate only when independent ownership is warranted.

### 2. Identify problems
Record each concrete current difficulty (`PRxx`) with its `Basis`. Separate difficulty from cause, impact, and proposed solution at evidence-supported confidence. If scope supplies only a solution, record a grounded assumption or preserve the gap.

### 3. Identify expectations
Link each expectation (`EXxx`) to addressed `PRxx` items and state the observable change expected by users, business, or operations. Cite metrics only when supplied; **PROHIBITED:** invent targets.

### 4. Identify personas
Include directly interacting/affected personas (`PExx`) plus participants materially affecting a result or handoff. Capture role, responsibilities, authority to act/decide, current activity, difficulty, desired activity, and linked problems/expectations. **PROHIBITED:** infer permission from a role title. Ask about missing activity/authority only when it changes scope, behavior, value, constraints, or priority; mark grounded inferences provisional and preserve other gaps as unknown.

### 5. Identify functionalities
Start from a persona activity and coherent objective; name each functionality (`FNxx`) as an action (e.g., "Browse courses"). Link personas, problems, expectations, specific benefit, and `Basis`. Group supporting PBIs and identify which benefit each PBI enables when a functionality has several.

### 6. Generate PBIs
1. **Behavior & quality discovery:** Before/during decomposition, investigate main and alternate journeys, rules, states/transitions, exceptions, integrations, permissions, handoffs, and recovery behavior affecting outcomes. Walk each functionality in persona usage order. Probe material quality attributes (security, privacy, performance, availability, accessibility, reliability, auditability, compliance, compatibility, recovery); record supplied constraints without inventing metrics, SLAs, architecture, or implementation choices, placing each in Product context, a flow, or PBI detail by scope.
2. **Splitting & acceptance:** Express each `PBIxx` as an independently understandable result with observable outcome and benefit (concise description or user story).
   - **Split when:** independent observable results, separately verifiable acceptance, distinct commercial priorities, or a decision blocks only one independent result.
   - **Keep together when:** indivisible result, split has no observable value, or split is purely technical layer.
   - **Cross-cutting obligations:** Make a PBI only if itself an independent verifiable capability; otherwise record as a rule, constraint, or AC. Write verifiable acceptance criteria for every known behavior (use [functionality details](references/functionality-details.md) when warranted).
3. **Sequence vs. dependency vs. commercial rank:** Record `Journey step` where order matters (`null` for parallel/alternative actions). Keep journey sequence (used first), functional dependency (prerequisite outcome in flow or PBI detail), and commercial priority (delivered first) strictly separate — sequence alone establishes neither dependency nor rank.
   - Compare PBIs in the same scope for commercial delivery using declared objective and impact, frequency, or commitment evidence. Explain order in one sentence (`Priority reason`), distinguishing `confirmed`, `proposed`, and `pending` and keeping justified ties. **PROHIBITED:** derive delivery rank from file position or journey position.
   - In interactive mode, show proposed order when material choice remains, preferring comparative questions settling multiple ranks and reusing supplied ordering evidence.
4. **Refinement readiness:**
   - `ready_for_refinement`: central behavior, result, boundaries, known acceptance criteria, applicable rules, and dependencies are clear enough for refinement (missing commercial priority or complementary uncertainty alone does not block).
   - `needs_clarification`: a material decision controlling central behavior remains open. Give an uncertain independent outcome with its own value its own PBI.

### 7. Validate traceability
Verify each PBI's links to functionality, persona, main problem, and main expectation, the source/decision behind every material claim, and all affected/inherited assumptions or questions (`Decision refs`). Check behavior, exceptions, rules, acceptance, dependencies, and quality constraints alongside structural links; keep evidence coverage distinct from behavioral completeness. Derive `## 7. Traceability` from PBI blocks and verify bidirectional parity.

### 8. Review gaps and apply decisions
- Raise gaps during discovery before consolidating affected decisions; ask **only** when the answer changes behavior, scope, value, constraints, or delivery priority. Describe affected behavior/records and ground recommendations in evidence. When sources disagree, cite both and keep disagreement open until resolved. Revisit affected steps when new facts change earlier results.
- Apply question outcomes per mode; recheck affected outcomes, benefits, relative priorities, refinement states, and index links after any decision change (even late) while preserving independent work. Documented questions with impact and affected records are valid discovery results. Resolve or record material gaps (impact, affected records, next action) before Step 9. Use `No open questions.` when scope supplies all decisions.

### 9. Investigate UI prototypes before closing discovery
Assess UI prototypes before final validation/publication **if** frontend scope is identified, the requester requested one, or discovery found a concrete review need; read [UI prototype discovery and handoff](references/ui-prototypes.md). Frontend scope triggers assessment, not automatic generation.
- Reuse existing evidence when sufficient; define review goal, journeys/PBIs, fidelity, and behavior level first, applying interactive/autonomous decision handling before writing files.
- When generation is selected, pass the approved scope and any supplied visual source to `ui-prototype` per [UI prototype discovery and handoff](references/ui-prototypes.md).
- **Packaging & revalidation:** Use the [prototype layout and review gates](references/ui-prototypes.md#generate-and-package). Revisit affected discovery records and repeat Step 7 when findings change behavior. Record unresolved findings with impact, affected IDs and next action.

## Output location

Save the working package under `docs/pbb/{unique-id}/` relative to the caller's working root. Use `PBB.md` as the entry point and keep companions in the package. Honor the caller's explicit working package directory. Use `{unique-id}` of at most 20 characters including hyphens.

Use caller-supplied `{unique-id}` verbatim; otherwise:
1. Check `docs/pbb/`: when revising the same backlog, reuse its directory name even if its title changed.
2. For a new backlog, take a short name from the feature/objective (product name if product-wide): lowercase ASCII, strip accents, collapse runs of spaces/punctuation to `-`, keep `a-z0-9-`, trim leading/trailing `-`, truncate at word boundary `<= 20` chars, trim trailing `-`.
3. On collision with a different backlog, add a scope qualifier (e.g., `course-catalog-app`) or numeric suffix starting `-2`, shortening base so `{unique-id}` stays `<= 20` chars; verify unused before creating.

## Document layout

Read [the output contract](references/output-contract.md) before drafting. Classify scope and reassess layout as discovery progresses, preserving IDs and history when moving content. Choose the simplest valid layout preserving evidence and behavior:

| Output | Reference | Separate when |
| --- | --- | --- |
| `PBB.md` | [Output contract](references/output-contract.md) | Always (entry point, nine sections, core records, companion index). |
| `context.md` | [Context](references/context.md) | Cross-cutting context, constraints, or responsibilities. |
| `flows/FLxx.md` | [Flows](references/flows.md) | Journeys with material branches, states, handoffs, integrations, or dependencies. |
| `rules.md` | [Rules](references/rules.md) | Shared rules or complex conditions/precedence. |
| `details/FNxx.md` | [Functionality details](references/functionality-details.md) | Functional detail that obscures `PBB.md`. |
| `decisions.md` | [Decisions](references/decisions.md) | Option history, excerpts, or propagation beyond core `Qxx`. |
| `coverage.md` | [Coverage](references/coverage.md) | Obligations needing an independent coverage map. |
| `ui-prototype/{slug}/` | [UI prototypes](references/ui-prototypes.md) | Generated discovery evidence (index its README once in `PBB.md`). |

- **Standalone vs. linked:** In standalone output, embed flow details (and supplied technical blocks) under Functionalities, place shared/unestablished context in a bold caption under Product, use the companion references to embed applicable content when separate files are unnecessary, and omit unavailable technical blocks. In linked packages, keep `PBB.md` as entrypoint indexing every companion once with a one-line explanation, using the flow technical block (choosing sections/formats from input) or `context.md` / Product caption for shared material. Single-file requests embed all applicable detail in that file.
- **Existing & legacy backlogs:** Preserve IDs and decision history. Reuse legacy backlogs by section headings; convert only when requested, preserving unknowns; treat external legacy docs as input, save revised output under `docs/pbb/{unique-id}/`, and validate before publishing.

## Validation and handoff

Run contract checks across every PBI and material statement, then read back the output as a fresh participant: reconstruct a normal journey, a blocked/exceptional path, and the effect of a revised decision; repair lost conditions and broken links. Verify visual-source prototypes (`README.md` vs. image for nested components/styling; HTML vs. `README.md` and source, preserving uncertainty without invented details) and supplied technical fidelity (commands, models, diagrams, asset refs). Report entry point, prototype links or disposition, coverage gaps, and remaining decisions; never claim complete coverage from section counts or parsing alone.

### Structured Return Summary (Orchestrator & Caller Handoff)

For `invocation=Orchestrated`, return the following JSON. Do NOT output conversational text. Use string arrays for IDs, paths and findings. Set missing scalars to null. `prototype` holds the [generator result](../ui-prototype/SKILL.md#orchestrated-generation) when applicable. Return `BLOCKED` with one question when participant input is essential.

```json
{"status":"COMPLETED|BLOCKED|FAILED","pbb_id":null,"slice":null,"complexity":null,"entry":null,"companions":[],"created":[],"updated":[],"retired":[],"ready_for_refinement":[],"needs_clarification":[],"decisions":[],"hypotheses":[],"evidence":[],"gaps":[],"prototype":null,"question":null}
```

For Standalone calls return the following summary:
- **Package identity & slice:** `pbb_id` (`<= 20` chars), executed slice (`full` | `discovery` | `personas` | `design` | `sequencing` | `prototype` | `selective-review`), complexity (`Low` | `Medium` | `High`), resolved working entry path, and touched companions.
- **Record & readiness delta:** created, updated, and retired (`Origin`) IDs; PBIs in `ready_for_refinement` vs. `needs_clarification`; priority states (`confirmed`, `proposed`, `pending`).
- **Decisions, hypotheses & evidence:** human-validated `Qxx` answers eligible for consolidation, provisional/`Axx` hypotheses, unresolved/deferred `Qxx` categorized by **Business / UX / Technical** impact, and qualified `Sxx` locators.
- **Prototype disposition:** `not_needed` / `waived` (justification), `reused_evidence` (locator), `generated` (working entry path, `fidelity`, `behavior`, `review_status`), or `deferred` (next action).
