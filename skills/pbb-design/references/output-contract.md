# PBB Markdown Output Contract

## Structure

Produce one entry document (`PBB.md`) with these nine H2 headings in exact order across both standalone and linked layouts:

1. `## 1. Product`
2. `## 2. Problems`
3. `## 3. Expectations`
4. `## 4. Personas`
5. `## 5. Functionalities`
6. `## 6. Product Backlog`
7. `## 7. Traceability`
8. `## 8. Assumptions`
9. `## 9. Open Questions`

- **REQUIRED:** Place literal `PBB-Contract: 2` inside `## 1. Product`. Format record headings as `### ID — Title` using English field labels below and descriptive values in the scope language.
- **Field syntax:** One field per line; the first colon after the label separates label and value (later colons belong to the value). Readers accept `Label:`, `**Label:**`, or `**Label**:`.
- **Scalars, lists & IDs:** Use `null` for unknown scalars, `[]` for empty relationships, and `[ID, ID]` for ID lists; keep required fields present. IDs use section prefix + positive integer (`>= 2` digits: `PR01`, `PBI01`…), unique per document and preserved across revisions and merges. On PBI split, assign successors new IDs, set `Origin` to the retired PBI ID, and update live references before publishing; reserve retired IDs (`Origin` is historical).
- **Incremental slices:** Early slices (`discovery`, `personas`) keep all nine headings in order with `PBB-Contract: 2` in `## 1. Product`, `[]` as the body of unpopulated record sections (`## 2`–`## 6`, `## 8`), and a header-only `## 7. Traceability` table when no PBIs exist. **PROHIBITED:** fabricate placeholder personas, functionalities, or PBIs.

## Records and fields

| Section | Prefix & required fields |
| --- | --- |
| `Product` | `PBB-Contract: 2`, `Intent`, `In scope`, `Boundaries`, `Sources`. Under `Sources:`, list `- S01 — Recoverable location` (PRD heading, identifiable scope text, or path + heading; include excerpt if source cannot be reopened). Empty: `Sources: []`. |
| `Problems` | `PR01…` — concrete current difficulty in title. Required: `Basis`. |
| `Expectations` | `EX01…` — observable change in title. Required: `Problems`, `Basis`. |
| `Personas` | `PE01…` — role in title. Required: `Current activity`, `Desired activity`, `Problems`, `Expectations`, `Basis`. |
| `Functionalities` | `FN01…` — persona action in title. Required: `Personas`, `Problems`, `Expectations`, `Benefit`, `Basis`. |
| `Product Backlog` | `PBI01…` — fields in PBI table below. |
| `Traceability` | Table (`PBI \| Functionality \| Persona \| Problem \| Expectation \| Decisions`) derived from PBI fields (1 row/PBI; comma-separated multiple IDs, `null` for unknown primary IDs, `[]` for empty decisions). |
| `Assumptions` | `A01…` — Required: `Statement`, `Basis`, `Affects`, `Validation`. Empty section body: `[]`. Reference `Qxx` directly if already recorded; cite `Qxx` in `Basis` when relying on it. |
| `Open Questions` | `Q01…` — question in title, fields below; keep answered questions here. Use `No open questions.` only when no question history exists. |

- **`Basis` rule:** Cite only source, question, or assumption IDs establishing that specific claim, preserving uncertainty for unsupported claims. A listed requirement establishes commercial order **only** if the source explicitly states the list is prioritized.

### PBI fields

| Field | Value contract |
| --- | --- |
| `Functionality`, `Persona` | One existing ID each (`FNxx`, `PExx`). The functionality must list the selected persona. |
| `Problem`, `Expectation` | One primary ID each (`PRxx`, `EXxx`), or `null` if unestablished. Optional `Additional problems` and `Additional expectations` follow primary IDs in `Traceability`. |
| `Outcome` | Observable business result/action; qualify parts governed by an unresolved rule. |
| `Benefit` | Specific benefit enabled, or the parent functionality's own ID when it has one unambiguous benefit. |
| `Journey step` | Positive integer in usage sequence, or `null`. Optional `Journey` names the journey when multiple exist. |
| `Delivery rank` | Positive integer comparable within document, or `null` (gaps and justified ties valid). |
| `Priority status` | `confirmed` (rank backed by source/human decision), `proposed` (rank inferred from evidence), or `pending` (`Delivery rank: null`). |
| `Priority reason` | One sentence citing supporting IDs, justifying a tie, or stating missing evidence for `pending`. |
| `Basis` | IDs establishing behavior (commercial rank evidence lives in `Priority reason`). |
| `Decision refs` | Effective `Qxx`/`Axx` IDs affecting behavior or priority, including inherited functionality decisions (`[]` if empty). |
| `Refinement state` | `ready_for_refinement` (functional scope refinable, even with pending priority) or `needs_clarification` (material decision controls core behavior). |
| `Next action` | Specific behavior to refine now or decision ID needed. |

### Question fields

Required: `Suggested answer`, `Rationale`, `Resolved answer`, `Answered by`, `Status`, `Affects` (affected `PR`, `EX`, `PE`, `FN`, `PBI`, `A`, `Q` IDs including PBIs; never `FL`/`ST`/`BR`/`AC`/`EV`/`S`), `Impact` (specific affected scope). Optional: `Basis` (cite both sources on conflict), `Human statement`, `Supersedes`.

| Event | `Answered by` | `Status` | `Resolved answer` |
| --- | --- | --- | --- |
| Human accepts or replaces suggestion | `human` | `Human validated` | Exact human answer (for acceptance, capture rule and record differing original wording in `Human statement`). |
| Model proposes grounded answer for new gap | `model` | `Provisional model assumption` | Provisional suggested answer. |
| Human defers decision | `unresolved` | `Deferred` | `Unresolved` (preserve deferral wording in `Human statement`). |
| Human does not know, or ungrounded | `unresolved` | `Unknown` | `Unresolved` (preserve uncertainty wording in `Human statement`). |

- **REQUIRED:** Keep original `Suggested answer` and `Rationale` (`Suggested answer: null` with gap in `Rationale` if ungrounded). New invocation mode never alters existing provenance. On decision replacement, list superseded `Qxx` IDs in `Supersedes`, retain history, and update `Affects` and `Decision refs`.

## Extended template and document ownership

### Progressive refinement

Use an explicit delivery horizon to focus new investigation. Preserve all supplied detail, required fields, known acceptance checks and publication gates at every horizon. Never infer timing from rank or readiness.

| Horizon | Focus |
| --- | --- |
| Future | Persona, problem, intended outcome, benefit and assumptions. Record the next validation action. |
| Planned | Add material rules, prerequisites and unresolved decisions. |
| Next delivery | Resolve material journey variants, exceptions and acceptance boundaries within scope. |
| Unknown | Follow the requested slice and investigate only gaps affecting the current decision. |

Defer speculative detail to the next refinement. When a primary problem or expectation is unknown, explain the gap and its effect on readiness in `Next action`. Apply the existing central-behavior test.

### Classify complexity and choose layout

Assess complexity after initial product understanding and revisit as dependencies, evidence, or material unknowns emerge. Rate dimensions qualitatively — one critical factor (e.g., critical integration in a small scope) can raise overall level. **PROHIBITED:** judge solely by PBI/file/character count, or treat `unknown` as simple.

| Dimension | Low | Medium | High |
| --- | --- | --- | --- |
| Scope | Localized capability | Related capabilities | Multiple processes/domains |
| Personas | Simple responsibilities | Different roles | Interdependent authorities |
| Journeys | Linear | Branches/alternatives | Interdependent journeys |
| Rules | Local | Shared | Combinations and precedence |
| States | Simple | Defined lifecycle | Interdependent lifecycles |
| Integrations | None/incidental | Material functional impact | Critical dependencies |
| Quality | Local constraints | Specific constraints | Cross-cutting constraints |
| Decisions | Local impact | Multi-function impact | Cross-cutting impact |
| Evidence | Concise | Multiple sources | Extensive or conflicting |

- **Low:** Fits cleanly in `PBB.md`: place context and shared technical context under Product, journey and rule tables under Functionalities, item details under each PBI, coverage after Traceability, and evidence under questions, using bold captions and tables so the nine headings and field parser remain intact.
- **Medium:** Separate only responsibilities meeting a trigger below to prevent duplication or ambiguity.
- **High:** Modularize warranted responsibilities linked from `PBB.md` ("Expected" never creates empty files).
- **Examples (illustrative):** Localized list filter -> Low (`PBB.md` only); shared eligibility rules + branching approval -> Medium (`rules.md` + flow); multi-role interdependent lifecycles + critical integration -> High (modular context, flows, rules, details, coverage).

Record result under `## 1. Product` after typed fields as a non-typed caption:

```md
**Complexity assessment (supplemental, not a typed field):** Medium — shared eligibility rules and a branching approval journey need independent detail.
```

### Package layout and companion ownership

Apply the [output location](../SKILL.md#output-location) for the package and companions. Keep one authoritative owner per fact and keep required core fields in `PBB.md` (a link alone never replaces an outcome, decision, or source); never split solely by length or create empty files. Discovery prototypes do not reclassify complexity; single-file requests follow [prototype packaging](#prototype-packaging) and embed detail directly. Read each target reference before drafting (this contract remains authoritative for core records/typed fields):

| Companion | Depth (L/M/H) | Separation trigger & authoritative scope | Reference |
| --- | --- | --- | --- |
| `PBB.md` | Req / Req / Req | Entry point: 9 sections, core records, global priorities, companion index. | This contract |
| `context.md` | Inc / Cond / Exp | Cross-cutting boundaries, vocabulary, actors/authority, constraints, quality, risks, shared tech context. | [Context](context.md) |
| `flows/FLxx.md` | Inc / Cond / Exp | Distinct journey with branches, states, handoffs, dependencies, or technical/integration details (`FLxx`/`STxx`). | [Flows](flows.md) |
| `rules.md` | Inc / Cond / Exp | Shared rules, exceptions, precedence, decision tables (`BRxx`). | [Business rules](rules.md) |
| `details/FNxx.md` | Inc / Cond / Exp | Functional behavior, scenarios, artifacts, ACs (`ACxx`) that would clutter `PBB.md`. | [Functionality details](functionality-details.md) |
| `decisions.md` | Inc / Cond / As warranted | Supporting excerpts, option history, change propagation beyond core `Qxx`. | [Decision history](decisions.md) |
| `coverage.md` | Inc / Cond / Exp | Source-statement map (`EVxx`) to owners and independent semantic checks. | [Source coverage](coverage.md) |
| `ui-prototype/{slug}/README.md` | Discovery artifact | Prototype entrypoint linking artifact/assets and `PBB.md` (index README once; never list raw assets as companions). | [Prototype packaging](#prototype-packaging) |

- **Navigation & backlinks:** Under `## 1. Product`, add `**Reading guide**` and `**Index**` linking every companion file once with a one-line purpose; leave no orphan files. Every companion links back to `PBB.md` (`../PBB.md`, `../../PBB.md`); for generated prototypes, index `README.md` once and use it to reach the entry artifact and assets without listing raw assets as companions. PBIs link to their details and details name parent IDs. Use relative links and stable anchors (`<a id="fl01"></a>` -> `[FL01](flows/FL01.md#fl01)`).
- **Package-scoped IDs:** Scope `FL`, `ST`, `BR`, `AC`, `EV` to the package and keep them **outside** typed core fields (`Basis` and `Decision refs` use only `S`, `Q`, `A`; `Affects` uses only `PR`, `EX`, `PE`, `FN`, `PBI`, `A`, `Q`). Preserve IDs on move/reclassification; retire removed IDs without reusing or renumbering unrelated records. Merge small companion roles when appropriate.
- **Functional prerequisites:** Use supplemental `**Functional dependencies:** [PBI02] — ...` (or `[]`) inside a PBI block, never in typed core fields. Flows cite `FLxx`/`PBIxx` prerequisites and may cross `FNxx`/`PBIxx`; keep dependencies separate from journey sequence and commercial rank.
- **Technical context:** Place flow commands, contracts, models, and diagrams in `flows/FLxx.md` (shared in `context.md` or Product bold caption; standalone under Functionalities); omit when unavailable. Preserve verified constraints, mark proposals/unknowns, and defer new design decisions to technical refinement.

Example entry index (under `## 1. Product`):

```md
**Reading guide**
Start with the Product Backlog (section 6). Each PBI links to its journey and details.

**Index**
- [context.md](context.md) — Boundaries, vocabulary, actors and success signals.
- [flows/FL01.md](flows/FL01.md) — Browse-by-level journey, steps and alternatives.
- [rules.md](rules.md) — Shared level conditions and precedence.
- [details/FN01.md](details/FN01.md) — Acceptance scenarios for browsing by level.
- [decisions.md](decisions.md) — Option history and change impact for open filter questions.
- [coverage.md](coverage.md) — Map from source statements to owners and checks.
```

### Prototype packaging

1. For Step 9, pass the authorized destination `ui-prototype/<slug>/` inside the selected package, the PBB entry path, review scope, source locators and affected IDs to the phase. Reuse the existing variant for revisions. Do not create directories until generation is selected.
2. For a single-file deliverable, embed the disposition, scope and rationale directly in Product. Never emit additional files. If generation is explicitly requested too, resolve this conflict before generation in Interactive or record it unresolved and preserve the backlog in Autonomous.
3. Apply the navigation rules above for each verified variant. Link relevant PBIs and flows to its README from supplemental captions. Preserve the generator's structured result for caller handoff. Failed or incomplete outputs must not replace verified references.
4. Record reused evidence with its locator. For waiver, deferral, pending or unnecessary work, capture rationale and next action in Product without dangling links. Apply review findings through the affected records' decision references.

### Preserving compound statements and evidence

Inventory material statements before reducing to PBIs: keep passages, speakers, qualifications, examples, exclusions, corrections, and option text alongside short letter answers. Record additions/exceptions separately; never infer value-level approval from broader approval.

Illustrative check (do not transfer into unrelated products): `"Design requires completed discovery. With no role selected, continue sequentially."` splits into two checks:

| Check | Given | When | Then |
| --- | --- | --- | --- |
| AC01 | Discovery incomplete | Designer requests design | Design remains blocked pending discovery |
| AC02 | No role selected and next step eligible | Participant continues | The next eligible step runs in sequence |

## Completeness and publication gate

Use the package writer's in-memory entry check before staging assets. On a decision provenance error reconcile the affected question with its original source and authority before retrying. Keep unsupported answers unresolved. Verify the staged package separately for links and companions.

Follow the [shared package component](../scripts/README.md) for CLI arguments and projection fields. Use `write` for structured projections into fresh directories. For SDK-reserved destinations or existing packages, draft in place and use `check` before publication. On failure, repair reported gaps and repeat. Never recreate a reserved directory or write temporary projections outside the caller's authorized scope.

Verify across both standalone and linked layouts before publishing:

1. **Package, links & moves:** Entry and companions sit in the working package; `PBB.md` indexes every companion and generated prototype `README.md` once; all links/anchors resolve without dangling IDs or orphans; companion files match complexity layout without empty modules. When moving content, preserve IDs, sources, history, and unaffected behavior while updating index/references. Single-file deliverables embed all detail, evidence, exclusions, dependencies, and source revisions inline and pass caller checks.
2. **Schema & parity:** Verify 9 headings, `PBB-Contract: 2`, required fields, unique IDs, typed references, valid rank/status/author/readiness enums, `Traceability` <-> PBI parity, `Affects` <-> `Decision refs` parity (including inherited decisions), and complexity caption under Product.
3. **Evidence & priority:** Reconcile source inventory <-> coverage map bidirectionally (every obligation owns a check or unresolved `Qxx`; proposals marked; inaccessible sources distinguished; superseded requirements off active routes; human decisions authoritative; conflicts preserved). Confirm `Priority reason` cites evidence rather than file/sequence order and dependencies name `PBIxx`/`FLxx`.
4. **Semantic & behavioral completeness:** Walk every PBI end-to-end (purpose -> behavior -> exceptions -> acceptance -> evidence) and reverse from every `Qxx`/`Axx` (paths reachable or explained-blocked, cycles exit, concrete `Next action`). Assess semantic completeness separately from source coverage (conditions, outcomes, exceptions, rules, acceptance, dependencies, quality, decision impacts, supplied technical fidelity). Mark central-behavior gaps `needs_clarification` while keeping independent supported outcomes `ready_for_refinement`.
5. **Prototypes:** Confirm recorded disposition; for generated artifacts verify unique `ui-prototype/` subdir, indexed README, backlink, reachable assets, `fidelity`/`behavior`/`review_status`, and zero provisional options treated as confirmed decisions.

## Reading a feature

1. Locate PBIs in `## 7. Traceability` and read their `FNxx`, `PExx`, `PRxx`, and `EXxx` records.
2. Follow `Basis` and expand `Decision refs` (including inherited `Qxx`/`Axx`); include answers, authors, status, impact, and supporting excerpts in handoffs if recipients cannot open sources.
3. Read `Delivery rank` with `Priority status`; explain tradeoffs between commercial order and operational dependencies (operational priority requires its own reasoning).
4. Refine supported outcomes and cite exact `PBIxx`/`Qxx` for pending core behavior; revisit affected records and relative ranks when a decision changes. For legacy backlogs without the marker, use existing headings and preserve unknowns.

## Example

```markdown
## 1. Product
PBB-Contract: 2
Intent: Help learners find courses suited to their experience.
In scope: Show the available level in the list and filter results by level.
Boundaries: The first release covers courses that already have a level. The filter's treatment of courses without a level remains open.
Sources:
- S01 — Supplied scope, first release: “Today learners open course pages one by one to check the level. In the first release, show the available level in the list for courses that already have one.”
- S02 — Supplied scope, filter: “Learners should be able to narrow results by level. We will decide how the filter treats courses without a level.”

## 2. Problems
### PR01 — Checking levels requires opening several course pages
Basis: [S01]

## 3. Expectations
### EX01 — Identify suitable courses while browsing the catalogue
Problems: [PR01]
Basis: [S01, S02]

## 4. Personas
### PE01 — Learner choosing a course
Current activity: Opens each course page to check the level.
Desired activity: Identifies suitable courses in the list.
Problems: [PR01]
Expectations: [EX01]
Basis: [S01, S02]

## 5. Functionalities
### FN01 — Browse courses by level
Personas: [PE01]
Problems: [PR01]
Expectations: [EX01]
Benefit: Choose suitable courses with fewer individual page visits.
Basis: [S01, S02]

## 6. Product Backlog
### PBI01 — See available course levels in the list
Functionality: FN01
Persona: PE01
Problem: PR01
Expectation: EX01
Outcome: The learner sees the level in the list for each course that has one.
Benefit: FN01
Journey step: 1
Delivery rank: 1
Priority status: confirmed
Priority reason: S01 and Q01 establish showing levels as the first release.
Basis: [S01]
Decision refs: [Q01]
Refinement state: ready_for_refinement
Next action: Refine how to show the levels of courses that already have one.

### PBI02 — Narrow results to a selected level
Functionality: FN01
Persona: PE01
Problem: PR01
Expectation: EX01
Outcome: The learner can browse results for the selected level. Q02 determines how the filter handles courses without a level.
Benefit: FN01
Journey step: 2
Delivery rank: 2
Priority status: confirmed
Priority reason: The decision maker placed filtering after showing levels in Q01.
Basis: [S02]
Decision refs: [Q01, Q02]
Refinement state: needs_clarification
Next action: Clarify Q02 before specifying the complete filter result.

## 7. Traceability
| PBI | Functionality | Persona | Problem | Expectation | Decisions |
|---|---|---|---|---|---|
| PBI01 | FN01 | PE01 | PR01 | EX01 | Q01 |
| PBI02 | FN01 | PE01 | PR01 | EX01 | Q01, Q02 |

## 8. Assumptions
[]

## 9. Open Questions
### Q01 — Which capability should ship first?
Suggested answer: Show levels in the list before offering the filter.
Rationale: S01 identifies what the first release should include.
Resolved answer: Show levels in the list first, then add the filter.
Answered by: human
Status: Human validated
Affects: [PBI01, PBI02]
Impact: Sets the commercial order of the two items.

### Q02 — How should the filter handle courses without a level?
Suggested answer: Include only courses with the selected level.
Rationale: This is the narrowest interpretation of filtering by level in S02.
Resolved answer: Unresolved
Answered by: unresolved
Status: Deferred
Human statement: We will decide that with the catalogue team later.
Affects: [PBI02]
Impact: The full set of filter results remains undetermined.
```
