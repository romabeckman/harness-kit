---
name: pbb-design
description: >
  Designs a Product Backlog using the Product Backlog Building (PBB)
  methodology from scope, evidence and decision history. Produces a standalone
  backlog or a linked set of Markdown documents for complex discovery.
---

<pbb_design>

<execution_mode>

## Mode Detection

Use autonomous mode when invoked by `autonomous-orchestrator` or given an explicit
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
boundaries. Catalogue the source sections or identifiable excerpts that support
the records. A requested capability can be confirmed while its cause or benefit
remains uncertain.

</step>

<step id="2" name="identify-problems">

## 2. Identify Problems

Describe the concrete difficulty people encounter today and record its basis.
For example, describe how users struggle to determine their account status.
Use a grounded assumption or preserve the gap if the scope supplies only a
solution.

</step>

<step id="3" name="identify-expectations">

## 3. Identify Expectations

Link each expectation to the problem it addresses and record the observable
change a person or the business expects. Use metrics only when supplied.

</step>

<step id="4" name="identify-personas">

## 4. Identify Personas

Include personas that interact with or are directly affected by the product.
Identify their role, what they do today, the difficulty they face, and what
they want to do with the product. Link the associated problems and expectations.
Ask about a missing activity when it changes a decision. Record grounded
inferences as provisional and preserve other missing details as unknown.

</step>

<step id="5" name="identify-functionalities">

## 5. Identify Functionalities

Start from the persona's activity. Name each functionality as an action, such
as “Browse courses.” Link the personas, problems, and expectations it addresses.
State the specific benefit and its basis. Group PBIs that support the activity
and identify which benefit each PBI enables if the functionality has several.

</step>

<step id="6" name="generate-pbis">

## 6. Generate PBIs

Walk through each functionality in the order the persona uses it. Split it into
independently understandable actions with observable outcomes and benefits.
Use a concise description or a user story. Record journey order where it
matters. Parallel or alternative actions can have no journey position.

After decomposition, compare PBIs in the same scope for commercial delivery.
Use the declared objective and available evidence of impact, frequency, or
commitment. Explain the order in one sentence per item. Distinguish confirmed
order, an evidence-based proposal, and pending order. Preserve justified ties.
File position and journey position never determine delivery rank.

In interactive mode, show the proposed order when a material choice remains.
Prefer a comparative question that can settle multiple ranks. Use explicit
ordering evidence already supplied.

Identify what can be refined now and what requires a decision. A priority gap
alone can coexist with known behavior ready for refinement. When a behavior
gap leaves an independent outcome with its own value, give that outcome its
own PBI.

</step>

<step id="7" name="validate-traceability">

## 7. Validate Traceability

Verify each PBI's links to its functionality, persona, main problem, and main
expectation. Check the source or decision behind each material claim and link
any assumptions or questions that affect the PBI, including inherited ones.
Derive the index from the PBI blocks and verify agreement in both directions.

</step>

<step id="8" name="identify-gaps">

## 8. Review Gaps and Apply Decisions

Raise gaps during discovery before consolidating the affected decisions. Ask
when the answer changes scope, behavior, benefit, or delivery order. Describe
the affected behavior and records and ground each recommendation in the
available evidence. If sources disagree, cite both and preserve the
disagreement until a decision resolves it.

Apply the outcomes of the questions according to the execution mode. Recheck
the affected outcomes, benefits, relative priorities, refinement states, and
index links after a decision changes, even if it arrives late. Preserve work
that is independent of a local gap. A documented question with its impact and
affected items is a valid discovery result. Use an empty question history
when the scope already supplies the necessary decisions.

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
| `context.md` | [Context](references/context.md) | When boundaries, vocabulary or actor context need a separate document. |
| `flows/FLxx.md` | [Flows](references/flows.md) | For journeys with steps, dependencies, alternatives or technical details that need separate documentation. |
| `rules.md` | [Rules](references/rules.md) | For business rules shared across steps or PBIs. |
| `details/FNxx.md` | [Functionality details](references/functionality-details.md) | For acceptance scenarios and exceptions grouped by functionality. |
| `decisions.md` | [Decisions](references/decisions.md) | When decision history or evidence needs detail beyond the core records. |
| `coverage.md` | [Coverage](references/coverage.md) | When the source inventory needs a separate verification map. |

Choose the simplest layout that preserves the evidence. Keep one entry point
with the nine PBB sections and stable IDs. For complex scopes, distribute
functional detail across linked Markdown files following the extended template.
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
Compare technical blocks and integration details, including commands, models,
diagrams and asset references, with the supplied material for fidelity.
Report the entry point, coverage gaps and decisions still needed. Never claim
complete coverage from section counts or successful parsing alone.

</validation>

</pbb_design>
