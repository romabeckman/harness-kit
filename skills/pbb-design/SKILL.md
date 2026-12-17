---
name: pbb-design
description: >
  Designs a Product Backlog using the Product Backlog Building (PBB)
  methodology from scope, evidence and decision history. Produces a standalone
  backlog or a linked package, with UI prototypes when needed for discovery.
---

<pbb_design>

<execution_mode>

## Mode Detection

Use autonomous mode when invoked by `run-downstream` or given an explicit
autonomous runtime context. Otherwise use interactive mode.

- **Interactive.** Ask one material question at a time. Show its suggested
  answer, rationale, and affected scope. Let the person accept, replace, defer,
  or mark the answer unknown. Preserve their wording and the original
  suggestion. Finalize after each question has one of these dispositions.
- **Autonomous.** Continue without prompts. For each new material gap, record
  the suggested answer and rationale and use the suggestion provisionally when
  supported. Preserve an unresolved state when there is no grounded suggestion
  or the sources conflict. A model suggestion never confirms a business
  decision.

In both modes, consult existing answers before asking or inferring. Preserve
prior human answers, deferrals, and unknowns entry by entry. Apply an explicit
human decision to the affected records even when it replaces a prior decision
or contradicts the suggestion. Record which decision it revises.

## Execution Scope: Full, Incremental, Resume, and Selective Review

Run the full nine-step process end-to-end by default when invoked standalone without a stage selector. When invoked incrementally (such as by `run-upstream` or a targeted operator request), execute only the requested slice while keeping `docs/pbb/{unique-id}/PBB.md` valid under PBB Contract 2:

| Slice | Active steps | Required behavior |
| --- | --- | --- |
| `full` (default) | Steps 1–9 | Complete discovery, backlog decomposition, traceability, gap review, and UI prototype assessment. |
| `discovery` | Steps 1–3, 8 | Author or update `1. Product`, `2. Problems`, `3. Expectations`, `8. Assumptions`, and `9. Open Questions`. Keep unelaborated sections (`4`–`7`) present with empty `[]` bodies (or header-only `Traceability` table) rather than inventing placeholder personas or PBIs. |
| `personas` | Steps 4, 8 (+ `flows/`) | Reuse grounded `Product`, `Problems`, and `Expectations`; author or revise `4. Personas` (`PE01…`) and warranted `flows/FLxx.md` companions. |
| `design` | Steps 5–8 (+ companions) | Author or revise `5. Functionalities` (`FN01…`), `6. Product Backlog` (`PBI01…`), `7. Traceability`, and warranted `rules.md`, `details/FNxx.md`, `decisions.md`, and `coverage.md`. |
| `sequencing` | Step 6 (ranking), 7–8 | Update `Delivery rank`, `Priority status`, `Priority reason`, and affected `Decision refs` / `Refinement state` without rewriting unrelated behavior. |
| `prototype` | Step 9 (+ Steps 7–8 if findings change behavior) | Assess or execute UI prototyping (`ui-prototype` / `read-ui-prototype`) against existing PBB or supplied upstream context, or record an explicit waiver/disposition. |
| `selective-review` | Targeted records + Steps 7–8 | Revise or audit specified records/companions (`PBIxx`, `FNxx`, `FLxx`, `rules.md`, `Qxx`) and re-verify bidirectional traceability on affected items without disturbing independent verified records. |

When resuming an existing `docs/pbb/{unique-id}/` package (or an explicit `{unique-id}` supplied by `run-upstream`), load `PBB.md` and only relevant linked companions. Preserve all assigned IDs, retired `Origin` history, and human answer provenance (`Answered by`). If a referenced existing package is inaccessible on disk, stop file edits and report the package as `unavailable` rather than reconstructing IDs from conversation summary.

</execution_mode>

<objective>

# PBB Design

Transform an initial product or feature scope into a traceable Product Backlog
using Product Backlog Building (PBB). Preserve available technical context in
the related flows, including integrations when supplied. Leave new architecture
and implementation decisions to technical refinement.

</objective>

<input>

Use the supplied product or feature scope as the primary input. Use additional
project context and decision history when relevant. Keep each material claim
tied to evidence or marked as unknown or provisional.

If the caller supplies a `business-memory retrieve` packet (or `run-upstream` change context with `change:<id>`, vision guardrails, and prior decisions), use the relevant canonical rules, living capabilities, UX baselines (`03-product/design/`), decisions, qualified sources, and evidence gaps before asking discovery questions. If only an authorized domain-repository root is supplied, use `business-memory retrieve` read-only for the selected scope. Do not infer a domain root or edit it. Keep business authority distinct from project implementation evidence; surface material contradictions between the requested scope, existing PBB records, and canonical domain rules.

When refining an existing project, read `docs/business/intent.md` if present.
Read other business documents only when they inform the backlog, such as
steering for priorities or scope for boundaries. Find them through the project's
`docs/.graph.json` or directly under `docs/business/`.

When technical context is relevant, consult supplied technical information or
existing project documentation and code as needed to verify it. Record the
source and distinguish established constraints from suggestions or unknowns.
Preserve supplied commands, schemas, data models, diagrams and other technical
artifacts in their original notation when available. Mark redacted secrets and
identify unavailable sources or conflicting versions.
Do not introduce a stack, architecture or implementation plan to fill gaps.

</input>

<process>

<step id="1" name="understand-product">

## 1. Understand the Product

Before summarizing, inventory material statements from the initial scope,
attachments, conversation and later corrections. Split compound answers into
individual obligations. Keep source locators, exact qualifications, examples,
exclusions and changes of direction. Link a letter answer to the option text
shown in that turn. Distinguish accepted behavior from incidental examples,
proposed defaults and implementation suggestions. Never reconstruct a quote.

Extract the product name or temporary name, intention, included scope, and known
boundaries. Investigate the motivation, current situation (AS-IS), desired
situation (TO-BE), objectives and material constraints. Catalogue the source
sections or identifiable excerpts that support the records. A requested
capability can be confirmed while its cause or benefit remains uncertain.
After this initial understanding, classify complexity using
`references/output-contract.md`. Reassess it when discovery reveals a critical
integration, dependency, uncertainty or cross-cutting concern. Unknown
information is not evidence that a dimension is simple. Keep the classification
and a short rationale in the Product section's supplemental block.

Consult the relevant reference for each responsibility even when its content
will be incorporated into `PBB.md`. Separate only when the responsibility needs
an independent source of truth.

</step>

<step id="2" name="identify-problems">

## 2. Identify Problems

Describe the concrete difficulty people encounter today and record its basis.
Distinguish the difficulty from its cause, impact and any proposed solution;
keep each at the confidence level supported by evidence. Use a grounded
assumption or preserve the gap if the scope supplies only a solution.

</step>

<step id="3" name="identify-expectations">

## 3. Identify Expectations

Link each expectation to the problem it addresses and record the observable
change a user, the business or operations expects. Use metrics only when
supplied; do not invent targets.

</step>

<step id="4" name="identify-personas">

## 4. Identify Personas

Include personas that interact with or are directly affected by the product.
Identify their role, responsibilities, authority to act or decide, what they do
today, the difficulty they face, and what they want to do with the product.
Include other participants who materially affect a result or handoff. Do not
infer permission from a role title. Link the associated problems and
expectations. Ask about a missing activity or authority only when it can change
scope, behavior, value, constraints or priority. Record grounded inferences as
provisional and preserve other missing details as unknown.

</step>

<step id="5" name="identify-functionalities">

## 5. Identify Functionalities

Start from the persona's activity and a coherent objective. Name each
functionality as an action, such as “Browse courses.” Link the personas,
problems, and expectations it addresses. State the specific benefit and its
basis. Group PBIs that support the activity and identify which benefit each
PBI enables if the functionality has several.

</step>

<step id="6" name="generate-pbis">

## 6. Generate PBIs

Discover behavior before and during decomposition: investigate the main and
alternate journeys, rules, states and transitions, exceptions, integrations,
permissions, handoffs and recovery behavior that materially affect outcomes.
Walk through each functionality in the order the persona uses it. Split it
into independently understandable results with observable outcomes and
benefits. Use a concise description or a user story. Record journey order where
it matters. Parallel or alternative actions can have no journey position.

Split PBIs when they have independent observable results, separately verifiable
acceptance, distinct commercial priorities, or when a decision blocks only one
independent result. Keep them together when the result is indivisible, a split
would have no observable value, or the proposed split is only by technical
layer. Make a cross-cutting obligation a PBI only when it is itself an
independent, verifiable capability; otherwise record it as a rule, constraint
or acceptance criterion. Write verifiable acceptance criteria for every
known behavior, using `references/functionality-details.md` where useful.

Investigate material quality attributes, such as security, privacy,
performance, availability, accessibility, reliability, auditability,
compliance, compatibility and recovery. Record supplied constraints without
inventing metrics, SLAs, architecture or implementation choices. Place each
constraint in Product context, a journey or a PBI detail according to its scope.

Distinguish journey sequence (what is used first), functional dependency (what
must exist for another outcome), and commercial priority (what should be
delivered first). A sequence alone does not establish a dependency or rank.
Record prerequisites and affected outcomes in the applicable flow or PBI
detail, and keep delivery ranking grounded in its own evidence.

After decomposition, compare PBIs in the same scope for commercial delivery.
Use the declared objective and available evidence of impact, frequency, or
commitment. Explain the order in one sentence per item. Distinguish confirmed
order, an evidence-based proposal, and pending order. Preserve justified ties.
File position and journey position never determine delivery rank.

In interactive mode, show the proposed order when a material choice remains.
Prefer a comparative question that can settle multiple ranks. Use explicit
ordering evidence already supplied.

Identify what can be refined now and what requires a decision. A PBI is ready
when its central behavior, result, boundaries, known acceptance criteria,
applicable rules and dependencies are understood well enough for refinement. A
decision controlling the central behavior blocks that PBI; a complementary
uncertainty or missing commercial priority does not automatically block it. A
priority gap alone can coexist with known behavior ready for refinement. When
a behavior gap leaves an independent outcome with its own value, give that
outcome its own PBI.

</step>

<step id="7" name="validate-traceability">

## 7. Validate Traceability

Verify each PBI's links to its functionality, persona, main problem, and main
expectation. Check the source or decision behind each material claim and link
any assumptions or questions that affect the PBI, including inherited ones.
Check behavior, exceptions, rules, acceptance, dependencies and quality
constraints as well as structural links. Distinguish evidence coverage from
whether discovered behavior is complete. Derive the index from the PBI blocks
and verify agreement in both directions.

</step>

<step id="8" name="identify-gaps">

## 8. Review Gaps and Apply Decisions

Raise gaps during discovery before consolidating the affected decisions. Ask
only when the answer can change behavior, scope, value, constraints or delivery
priority. Describe the affected behavior and records and ground each
recommendation in available evidence. If sources disagree, cite both and
preserve the disagreement until a decision resolves it. Revisit affected
discovery steps when new information changes an earlier result.

Apply the outcomes of the questions according to the execution mode. Recheck
the affected outcomes, benefits, relative priorities, refinement states, and
index links after a decision changes, even if it arrives late. Preserve work
that is independent of a local gap. A documented question with its impact and
affected items is a valid discovery result. Resolve or record material gaps
with their impacts, affected records, and next action before the final UI
prototype assessment. Use an empty question history when the scope already
supplies the necessary decisions.

</step>

<step id="9" name="investigate-ui-prototypes">

## 9. Investigate UI Prototypes Before Closing Discovery

At the end of discovery, before final backlog validation and publication,
assess UI prototypes if frontend scope was identified, the requester asked for
a prototype, or a discovery finding established a concrete need for one. Read
[UI prototype discovery and handoff](references/ui-prototypes.md). Frontend
scope triggers assessment, not automatic creation.

Reuse existing evidence when sufficient. Establish the review goal, relevant
journeys or PBIs, fidelity, and behavior for each proposed prototype. If the
request includes an image, screen, frame, or mockup that will inform a
prototype, first use `read-ui-prototype` to produce a structural Markdown
specification. Preserve the identifiable component hierarchy down to internal
elements, layout, visible states, interactions, content, navigation,
responsive behavior, and observed styling, following that reader's contract;
mark illegible details as unknown instead of filling them in. Save the reader's
specification as that prototype's `README.md`. Then use `ui-prototype` in
explicit generate mode, passing both the original visual source and the
specification as inputs, to create the HTML artifact. Keep the image as visual
evidence and the specification as a detailed handoff; neither turns proposed
behavior into a confirmed product decision.

When there is no visual source, use `ui-prototype` in generate mode from the
approved scope. Do not invoke the reader or fabricate a visual specification;
use the generator's handoff instructions for the artifact README. Apply
interactive or autonomous decision handling before creating artifacts. Save
each generated prototype in its own subdirectory under
`docs/pbb/{unique-id}/ui-prototype/`. Multiple artifacts can belong to the same
backlog. Do not create placeholders or dangling links for proposals that are
not generated. Record how each artifact informs the backlog without treating
a prototype or a proposed behavior as a confirmed product decision.

If a prototype surfaces a material gap or correction, revisit the affected
discovery records and repeat traceability checks before publication. Discovery
is complete when material prototype decisions and findings are resolved or
recorded with their impact, affected records and next action. This step does
not add a heading to the nine-section `PBB.md` contract.

</step>

</process>

<output_format>

## Output location

In both modes, save all PBB documents under `docs/pbb/{unique-id}/` relative
to the project root. `{unique-id}` is a unique, descriptive directory name
derived from the backlog's scope. It must not exceed 20 characters, counting
hyphens. Save the entry document as
`docs/pbb/{unique-id}/PBB.md` and keep any companion files in that directory.

If the request provides a `{unique-id}`, use it exactly as the directory name and
do not derive another one. Otherwise, apply the naming steps below.

1. Check existing packages under `docs/pbb/`. When revising the same backlog,
   reuse its directory name, even if the backlog title changed.
2. For a new backlog, use a short name from the feature or objective. Use the
   product name for a product-wide backlog. Convert the name to lowercase
   ASCII, remove accents, and replace runs of spaces or punctuation with a
   single hyphen. Keep only letters `a-z`, digits `0-9`, and hyphens, and trim
   leading and trailing hyphens. For example, `Course Catalog` becomes
   `course-catalog`. Truncate the name at a word boundary so the result is at
   most 20 characters, and trim any trailing hyphen left by the truncation.
3. If the name is taken by a different backlog, add a meaningful scope
   qualifier, such as `course-catalog-app`. If that name is also taken,
   append the first available numeric suffix starting at `-2`. Shorten the base
   name as needed so the final `{unique-id}`, including the qualifier or
   suffix, stays within 20 characters. Confirm the chosen name is unused under
   `docs/pbb/` before creating the directory.

## Document layout

Read [the output contract](references/output-contract.md) before drafting.
Use the document reference for each type of content you produce.

| Output | Reference | When to use |
| --- | --- | --- |
| `PBB.md` | [Output contract](references/output-contract.md) | Always, for the entry point and core records. |
| `context.md` | [Context](references/context.md) | When context, constraints or responsibilities are cross-cutting. |
| `flows/FLxx.md` | [Flows](references/flows.md) | When a journey has material branches, states, handoffs, integrations or dependencies. |
| `rules.md` | [Rules](references/rules.md) | When rules are shared or need complex representation. |
| `details/FNxx.md` | [Functionality details](references/functionality-details.md) | When functional detail would make the main backlog hard to read. |
| `decisions.md` | [Decisions](references/decisions.md) | When decision history needs alternatives, evidence or impact beyond core records. |
| `coverage.md` | [Coverage](references/coverage.md) | When obligations need an independent coverage map. |
| `ui-prototype/{prototype-slug}/` | [UI prototype discovery and handoff](references/ui-prototypes.md) | For each prototype generated during discovery; when a visual source is supplied, its `README.md` is the `read-ui-prototype` specification and its HTML is generated by `ui-prototype`. Index the README in `PBB.md`. |

Classify the scope and choose the layout using the criteria and triggers in
`references/output-contract.md`. Reassess the classification as discovery
progresses; move detail between the entry and companion documents when the
classification changes, preserving IDs and history. Choose the simplest
layout that preserves evidence and behavior. Keep one entry point with the
nine PBB sections and stable IDs. For complex scopes, distribute functional
detail across linked Markdown files following the extended template.
Use the flow reference's technical block to preserve supplied technical details
and integrations with the journeys they support. Choose sections and formats
from the input. For shared information or material with no established journey,
use `context.md` when warranted or a bold caption under Product in `PBB.md`.
In standalone output, embed flow details under Functionalities. Omit technical
blocks when no relevant information is available. Use the other references to
embed applicable content when separate documents are unnecessary.
In a linked package, `PBB.md` is the entry point: it must contain an index that
links every companion file with a minimal one-line explanation, so a reader can
reach any document from it. When a caller requires a single file, embed the
applicable detail in that file.

When reviewing an existing backlog, keep its IDs and decision history. Reuse
legacy backlogs by their section headings. Convert a legacy document only
when requested, using the available evidence and preserving unknowns.
Use legacy documents outside the package as input and save the revised backlog
under `docs/pbb/{unique-id}/`. Validate it before publication.

</output_format>

<validation>

Run the contract checks for every PBI and every material source statement.
Read back the actual output as a new participant without the conversation.
Reconstruct a normal journey, a blocked or exceptional path when applicable,
and the effect of a revised decision. Repair lost conditions and broken links.
For a prototype based on a visual source, check the reader-generated README
against the image for nested component and styling coverage, then check the
HTML against both the README and source; preserve uncertainty markers and do
not introduce unsupported details.
Compare technical blocks and integration details, including commands, models,
diagrams and asset references, with the supplied material for fidelity.
Report the entry point, generated prototype links or applicable disposition,
coverage gaps, and decisions still needed. Never claim complete coverage from
section counts or successful parsing alone.

## Structured Return Summary (Orchestrator & Caller Handoff)

At the end of every full, incremental, resumed, or selective-review run, return a concise structured summary so `run-upstream`, `business-memory`, or a human operator can persist checkpoints and consolidate approved knowledge without re-parsing the entire package:

- **Package identity & slice:** `pbb_id` (`{unique-id}`, `<= 20` chars), executed slice (`full` | `discovery` | `personas` | `design` | `sequencing` | `prototype` | `selective-review`), complexity (`Low` | `Medium` | `High`), entry path `docs/pbb/{unique-id}/PBB.md`, and touched companion paths.
- **Record & readiness delta:** created, updated, and retired (`Origin`) IDs; PBIs in `ready_for_refinement` vs. `needs_clarification`; priority states (`confirmed`, `proposed`, `pending`).
- **Decisions, hypotheses & evidence:** human-validated `Qxx` answers eligible for durable domain consolidation, provisional model assumptions / `Axx` hypotheses, unresolved or deferred `Qxx` items categorized by **Business / UX / Technical** impact, and qualified `Sxx` evidence locators.
- **Prototype disposition:** `not_needed` / `waived` (with explicit justification), `reused_evidence` (locator), `generated` (`docs/pbb/{unique-id}/ui-prototype/{slug}/index.html` with `fidelity`, `behavior`, and `review_status`), or `deferred` (next action).

</validation>

</pbb_design>
