# PBB Markdown Output Contract

## Structure

Produce one entry document with the nine headings below in order. Apply the
extended template below in both standalone and multi-document layouts.

1. `## 1. Product`
2. `## 2. Problems`
3. `## 3. Expectations`
4. `## 4. Personas`
5. `## 5. Functionalities`
6. `## 6. Product Backlog`
7. `## 7. Traceability`
8. `## 8. Assumptions`
9. `## 9. Open Questions`

The first section contains the literal line `PBB-Contract: 2`. Use
`### ID — Title` for records and the English field labels below. Write
descriptive values in the language of the scope.

Read fields from the Markdown source, one field per line. The first colon
after the label separates it from the value. Later punctuation belongs to the
value. When reading, accept a plain label, `**Label:**`, or `**Label**:`.

Use `null` for an unknown scalar and `[]` for an empty relationship. Keep
required fields present. Write lists of IDs as `[ID, ID]`. IDs use the section's
prefix and a positive number padded to at least two digits. IDs are unique
within a document. Preserve them across revisions and retain document
identity when combining products. When splitting a PBI, give each successor a
new ID, set `Origin` to the retired PBI ID, and update live references before
publishing. Reserve retired IDs. `Origin` is historical.

## Records and fields

| Section | Required content |
| --- | --- |
| Product | Marker and fields `Intent`, `In scope`, `Boundaries`, `Sources`. Under `Sources:` list entries as `- S01 — Recoverable location`, such as a PRD heading, identifiable text in the supplied scope, or a path and heading. Include the supporting excerpt in the source entry if it cannot be reopened. Use `Sources: []` if empty. |
| Problems | `PR01…`. Describe the concrete current difficulty in the title. Field `Basis`. |
| Expectations | `EX01…`. State the observable change in the title. Fields `Problems`, `Basis`. |
| Personas | `PE01…`. Name the role in the title. Fields `Current activity`, `Desired activity`, `Problems`, `Expectations`, `Basis`. |
| Functionalities | `FN01…`. Name the persona's action in the title. Fields `Personas`, `Problems`, `Expectations`, `Benefit`, `Basis`. |
| Product Backlog | `PBI01…`. Use the PBI fields below. |
| Traceability | One row per PBI with columns `PBI`, `Functionality`, `Persona`, `Problem`, `Expectation`, `Decisions`. Derive cells from the PBI fields. Separate multiple IDs with commas, keep `null` for unknown primary IDs, and use `[]` for an empty decision list. |
| Assumptions | `A01…`. Fields `Statement`, `Basis`, `Affects`, `Validation`. Use `[]` as the section body if empty. If a question already records the hypothesis, reference its `Qxx` directly. An assumption that relies on a question links to it in `Basis`. |
| Open Questions | `Q01…`. Put the question in the title and use the question fields below. Keep answered questions in this section. Use `No open questions.` only when there is no question history. |

`Basis` is a list of source, question, or assumption IDs that support the
specific claim in the record. Cite evidence that establishes the claim.
A requirement appearing in a list only establishes commercial order if the
source says the list is prioritized. Use the available evidence for each
claim and preserve the uncertainty of claims without evidence.

### PBI fields

| Field | Value |
| --- | --- |
| `Functionality`, `Persona` | One existing ID each. |
| `Problem`, `Expectation` | One primary ID each, or `null` when discovery could not establish it. Optional `Additional problems` and `Additional expectations` list further IDs. Include those IDs after the primary ones in the index. |
| `Outcome` | Observable business result or action the persona can perform. Qualify the part dependent on an unresolved rule. |
| `Benefit` | The specific benefit enabled by the PBI. Use its `FNxx` ID if the functionality has a single unambiguous benefit. |
| `Journey step` | Positive integer in the functionality's usage sequence, or `null`. When the functionality has multiple journeys, give the relevant journey name in the optional `Journey` field. |
| `Delivery rank` | Positive integer comparable within this document, or `null`. Gaps and justified ties are valid. |
| `Priority status` | `confirmed` for a positive rank established by explicit evidence or a human decision, `proposed` for a positive rank inferred from evidence, or `pending` for rank `null`. |
| `Priority reason` | One sentence citing the IDs supporting the order or inference, justifying a tie, or identifying the evidence missing for a pending order. |
| `Basis` | IDs that establish the item's behavior. Its commercial order has its own evidence in `Priority reason`. |
| `Decision refs` | Effective `Qxx` and `Axx` IDs affecting behavior or priority, including material decisions inherited from its functionality. Use `[]` when empty. |
| `Refinement state` | `ready_for_refinement` when the functional scope can be refined, including when only commercial priority is unresolved. Use `needs_clarification` when a material decision controls the core behavior. |
| `Next action` | What to refine now or which decision to obtain, including its ID when available. |

### Question fields

Each question has `Suggested answer`, `Rationale`, `Resolved answer`,
`Answered by`, `Status`, `Affects`, and `Impact`. `Affects` lists the
IDs whose current behavior, boundaries, benefit, or priority depend on the
decision. Include affected PBIs. `Impact` names the specific part of the
business scope affected. Use optional `Basis` to link evidence, including both
sources when there is a conflict.

| Event | `Answered by` | `Status` | `Resolved answer` |
| --- | --- | --- | --- |
| Human accepts or replaces the suggestion | `human` | `Human validated` | Preserve the original human answer. For acceptance, capture the accepted rule and use `Human statement` for the original wording if it differs. |
| Model suggests a grounded answer for a new gap | `model` | `Provisional model assumption` | The provisional suggested answer. |
| Human defers the decision | `unresolved` | `Deferred` | `Unresolved` |
| Human says they do not know, or no answer can be grounded | `unresolved` | `Unknown` | `Unresolved` |

Keep the original suggestion and rationale. Use `Suggested answer: null` if
there is no grounded suggestion and explain the gap in `Rationale`. Preserve
any original deferral or expression of uncertainty in `Human statement`.
The mode of a new invocation has no effect on existing answer provenance.
When a new decision replaces an earlier recorded decision, use
`Supersedes` with the earlier `Qxx` IDs, preserve their history, and update
`Affects` and `Decision refs` to reflect the current effects.

## Extended template and document ownership

### Choose a layout before drafting

Use a single document when the behavior, decisions and evidence remain easy
to follow together or the caller explicitly requires one output. Use linked
documents when independent journeys, multiple roles with prerequisites,
shared rules, substantial decision history or multiple delivery targets
would otherwise force omission or repetition. Explain the choice briefly.
Do not split solely by length or create empty files.

Save every package under `docs/pbb/{unique-id}/` relative to the project root.
Use the [directory naming rules in the skill](../SKILL.md#output-location) to
choose a unique name based on the backlog's scope and reuse it on revision.
Save the entry as `PBB.md` in the package directory in both layouts. Use the
following paths relative to that directory.

| Owner | Content |
| --- | --- |
| PBB.md | Entry point: nine sections, complete core records, global priorities, and an index linking every companion file |
| context.md | Boundaries, vocabulary, actors, responsibilities and success signals |
| flows/FL01.md | One journey with steps, dependencies, states and alternatives |
| rules.md | Shared conditions, exceptions, precedence and consequences |
| details/FN01.md | Item-specific scenarios, artifacts and acceptance criteria |
| decisions.md | Supporting excerpts, option history and change impact beyond the core Q records |
| coverage.md | Derived map from material source statements to owners and checks |

Use one authoritative location per fact. Keep required core fields in the
entry file. A link alone cannot replace an outcome, decision or source.
Group related detail by responsibility. Merge small companion roles when
appropriate. In standalone mode place context under Product, journey and
rule tables under Functionalities, item details under each PBI, coverage
after the traceability table and evidence under its question. Use bold
captions and tables so the nine headings and field parser remain intact.
Keep the minimal example below as a syntax illustration only.

Under Product provide a short reading guide and an index of the companion files.
The index lists every companion file in the package once, as a Markdown link
with a one-line purpose, and nothing else in the package is left unlinked. Each
companion file links back to `PBB.md`. The index is the only place that lists
file-level navigation; keep the explanations minimal and leave the detail in the
linked file. Each PBI links directly to
its applicable details and each detail names its parent IDs. Use relative
Markdown links and stable anchors, e.g. `<a id="fl01"></a>` with
`[FL01](flows/FL01.md#fl01)` from `PBB.md`. Scope all IDs to the package. Reserve
FL for flows, ST for steps, BR for rules, AC for acceptance scenarios and
EV for evidence fragments. Keep these IDs outside typed core fields such
as Basis and Decision refs. Use the original S, Q and A IDs there.
Never renumber unrelated records when moving or splitting content.

### Example of the entry index

Under `## 1. Product`, the index lists each companion file once with a one-line
purpose. Keep the explanations short and do not repeat the file's content.

```markdown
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

### Capture evidence before reducing it to backlog items

For each material statement record its source and recoverable passage,
speaker, status, requirement or exclusion, qualifiers and affected IDs.
Preserve the requested values, names, units, defaults, allowed alternatives,
examples and negatives. Inaccessible sources need sufficient excerpts to
recover the meaning. Redact secrets and unrelated personal data.
For a short answer such as "D", retain the original option wording and
the user's exact answer separately. Record additions and exceptions in the
same turn individually. Preserve the previous answer and its replacement.
Distinguish user-confirmed behavior, proposals, unknowns, explicit exclusions
and superseded statements. Never infer approval for a suggested number,
file layout or example from approval of a broader approach.

### Functional detail template

Apply each relevant block. A missing material value is an explicit gap with
a Q reference, while an inapplicable block can be omitted. Write in the
scope language. Keep code design and infrastructure choices in technical
refinement. Preserve explicitly requested interfaces, artifact names,
constraints and interaction examples as evidence even when technical.

**Context and boundaries**

| Objective | Actor and current difficulty | Observable success | Included | Excluded or deferred | Basis |
| --- | --- | --- | --- | --- | --- |
| … | … | … | … | … | Sxx |

**Journey and dependencies**

| Step | Actor | Trigger and input | Prerequisite IDs and condition | Action | Observable output and next state | Blocked path and recovery | Basis |
| --- | --- | --- | --- | --- | --- | --- | --- |
| ST01 | … | … | … | … | … | … | … |

Show who may start, decide, approve and resume. Distinguish a suggested
role from an authorization rule. Document alternate entry paths, defaults
when a role is absent, reusable results, interruptions and terminal outcomes
where supported. Describe which changes invalidate prior results and which
leave them valid. Use a diagram for branching when it clarifies the table.
Do not derive prerequisites from file numbering or commercial rank.

**Business rules**

| Rule | Applies when | Required behavior | Exception or conflict | Affected steps and PBIs | Basis |
| --- | --- | --- | --- | --- | --- |
| BR01 | … | … | … | … | … |

Preserve combinations of conditions, including AND versus OR. Record what
takes precedence only when established. Link conflicting sources to a Q.

**PBI detail**

For every PBI supply the main observable acceptance scenario and each
material exception supported by evidence. Include actor, input, expected
artifact or state, and what must stay unchanged. Prefer concrete examples
over generic instructions to refine later. Mark proposed scenarios as such.
A scenario may reference a shared rule instead of repeating its text.

| Check | PBI | Given | When | Then | Rule or step | Basis |
| --- | --- | --- | --- | --- | --- | --- |
| AC01 | PBIxx | … | … | … | … | … |

For user-facing interfaces preserve supplied commands, screens, options,
defaults, validation messages and fallback behavior. For a handoff describe
the artifact, producer, consumer, required contents, approval conditions
and lineage. Include illustrations only when supported by scope. Mark
unconfirmed examples explicitly. Avoid inventing interface contracts.

**Source coverage**

| Evidence | Source and excerpt | Disposition | Owner and affected IDs | Verification or reason excluded |
| --- | --- | --- | --- | --- |
| EV01 | Sxx or Qxx and recoverable wording | … | … | … |

Include every material statement, including superseded and rejected options
that could be mistaken for current scope. A compound decision can require
several rows. An exclusion needs an observable boundary or explanation,
not a new delivery item. Derive this map from evidence and live records.

### Example of preserving a compound decision

Illustrative input: "Design requires completed discovery. With no role
selected, continue sequentially." Preserve both obligations separately.

| Check | Given | When | Then |
| --- | --- | --- | --- |
| AC01 | Discovery incomplete | Designer requests design | Design remains blocked pending discovery |
| AC02 | No role selected and next step eligible | Participant continues | The next eligible step runs in sequence |

A summary such as "support role-based collaboration" loses both checks.
Do not transfer these example requirements into unrelated products.

### Completeness checks for both layouts

1. Compare the original evidence inventory to the coverage map in both
   directions. Every active obligation has an owner and check or an explicit
   unresolved decision. Every proposed behavior is identified. Distinguish
   an inaccessible source from a verified fact.
2. Walk every PBI from purpose through behavior, acceptance and exceptions
   to supporting evidence. Verify the reverse route from every decision.
   Confirm each next action names a specific scenario or missing decision.
3. Resolve links from their containing files, check anchor uniqueness,
   dangling IDs and inaccessible prerequisites. Check that every required
   step is reachable or has an explained blocker. Review cycles for an exit.
4. Recheck corrections against every affected document, including negative
   constraints and unaffected results. Remove obsolete requirements from
   active routes while retaining the history. Do not overwrite unrelated work.
5. For a portable single-file handoff, include the relevant detail, evidence,
   exclusions and dependencies directly. Do not rely on unavailable links.
   Preserve the source IDs and identify the revision. Validate the handoff
   independently against any additional requirements supplied by its caller.
6. If a material gap controls behavior, mark the affected item
   `needs_clarification`. Missing commercial order alone does not block
   refinement. Report unresolved coverage or unavailable validation explicitly.

## Publication checks

- Verify that the entry document and all companion files are under the same
  `docs/pbb/{unique-id}/` directory. Report the project-relative entry path.
- Verify that `PBB.md` links every companion file, that each link resolves, and
  that each companion file links back to `PBB.md`. Remove orphan files or link them.
- Verify headings, marker, required fields, unique IDs, typed references,
  and consistent rank, answer, and refinement states. Resolve each live
  reference or identify the missing ID before publishing.
- Check that the index agrees with every PBI block and that `Affects` agrees
  with each affected PBI's `Decision refs`. Include material inherited
  decisions when expanding the links. Keep supported behavior available
  when a different item is pending.
- Verify the provenance of each material behavior or ordering claim. Treat
  an explicit human decision as authoritative for the affected behavior.
  Preserve conflicting source references and unresolved parts.

## Reading a feature

1. Use the index to locate the feature's PBIs and read their functionality,
   persona, problem, and expectation records.
2. Follow `Basis` on the selected records and expand their `Decision refs`,
   including inherited questions and assumptions that affect these PBIs.
   In a handoff, include applicable decisions with answers, authors, status,
   and impact. Include supporting excerpts when the recipient cannot open
   the original sources.
3. Read rank with its priority status. Explain any tradeoff between commercial
   order and operational dependencies in planning. Operational priority levels
   require their own reasoning.
4. Refine supported outcomes and identify the PBI and question for each
   material pending behavior. When a decision changes, revisit affected
   records and relative ranks. For legacy documents without the marker, use
   the existing section headings and preserve unknowns.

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
