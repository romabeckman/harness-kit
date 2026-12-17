# Domain memory document contract

The root is a dedicated domain repository, not a project-memory `docs/` folder. Use Markdown for canonical records, JSON for derived indexes, Git for history. Create only warranted paths; do not require every optional document or folder. Preserve existing owners, names and IDs whenever possible.

## Layout and ownership

```text
ecommerce/
├── AGENTS.md
├── README.md
├── .digest.md
├── .graph.json
├── 00-project-status/
│   ├── overview.md
│   ├── roadmap.md
│   ├── dependencies.md
│   ├── risks.md
│   ├── changes/
│   │   └── archived/
│   └── projects/
├── 01-business/
│   ├── strategy/
│   ├── requirements/
│   ├── glossary/
│   ├── capabilities/
│   ├── rules/
│   ├── policies/
│   └── governance/
├── 02-processes/
│   ├── order/
│   │   └── .graph.json
│   ├── payment/
│   │   └── .graph.json
│   └── billing/
├── 03-product/
│   ├── product-briefs/
│   ├── requirements/
│   ├── user-journeys/
│   └── design/
│       ├── DESIGN.md
│       ├── EXPERIENCE.md
│       ├── wireframes/
│       ├── mockups/
│       ├── prototypes/
│       └── design-system/
├── 04-architecture/
│   ├── domain-model/
│   ├── bounded-contexts/
│   ├── system-landscape/
│   ├── decisions/
│   └── contracts/
│       ├── apis/
│       ├── events/
│       └── data/
└── 05-knowledge/
    ├── patterns/
    ├── best-practices/
    ├── lessons-learned/
    └── known-limitations/
```

| Area | Owns | Excludes |
| --- | --- | --- |
| 00 | Development changes, roadmap, project status, risks and dependencies | Runtime task ledger, execution logs, code |
| 01 | Business intent, strategy, business outcomes, concepts, policies, invariants, authority | Technical implementation and UI specifications |
| 02 | Business activities, handoffs, flows, lifecycle and process responsibilities | Service internals |
| 03 | Personas, product requirements, journeys, user experience, shared design decisions and relevant assets | Unapproved prototypes described as final design |
| 04 | Strategic architecture, domain model, bounded contexts, inter-system landscape, shared contracts | Service-specific tactical model and code routing |
| 05 | Durable domain-relevant patterns, lessons and limitations | Unverified generated guidance |

A capability may be planned, in progress or operational. Its normative definition and living evolution stay in `01-business/capabilities/<capability>.md`, separating operational slices from in-progress and pending slices and linking active and archived `change:*` records, rules (`01`), flows (`02`), UX baselines (`03`), and shared contracts (`04`); actual delivery progress is evidenced by `00-project-status/` and linked project memory. In `01-business/strategy/` (such as `vision.md`), pair product vision with an explicit Lean Inception **`Is / Is Not / Does / Does Not`** boundary matrix so recurring discovery cycles preserve scope guardrails.

Short-term exploratory prototypes remain in a project's `docs/pbb/<package>/ui-prototype/`. Working PBB packages default to `<work-repository>/docs/pbb/<pbb-id>/`; never store project working packages inside the domain repository unless explicitly configured and authorized, and never create dedicated upstream state folders or files (`docs/upstream/`, `workspaces/upstream/`, `UPSTREAM-STATE.json`, `UPSTREAM.md`, `MVP-CANVAS.md`). Promote reusable UI design and validated `read-ui-prototype` screen/interaction specifications to `03-product/design/` (`DESIGN.md`, `EXPERIENCE.md`, and attachments) only when authority, visual fidelity (`low`, `medium`, `high`), behavior level (`static`, `scripted`, `functional`), provisional elements and intentional omissions are explicit, giving future discovery and prototyping cycles an accurate UX baseline. Attachments stay next to their owning Markdown; list and link them in that document, never treat them as independent authority.

Setup creates root AGENTS.md, README.md, .digest.md, a scoped status overview, and the derived macro graph. Other paths are conditional on grounded knowledge. AGENTS.md explains retrieval, canonical ownership, evidence and authorized writes. README.md explains the domain and the six area responsibilities. Neither repeats canonical records. Do not create placeholders except explicitly marked material unknowns.

## Canonical record format (v1)

All Markdown under the six numbered areas is canonical and has exactly one fenced `memory` JSON block directly after the H1, except attachment Markdown under `03-product/design/{wireframes,mockups,prototypes,design-system}/`. Unlike `project-memory` (which uses YAML frontmatter), `business-memory` uses this fenced `memory` JSON block so standard-library tooling can parse and validate it deterministically; do not mix YAML frontmatter into canonical domain records. Link an attachment from its canonical owner. An attachment has no top-level `memory` fence and is omitted from the indexes; a document declaring one in those directories is canonical and must satisfy the full contract. `DESIGN.md` and `EXPERIENCE.md` remain canonical. Canonical records in areas `01`–`05` require `## PURPOSE`, `## KNOWLEDGE`, and `## EVIDENCE` H2 sections (`## OPEN QUESTIONS` and `## REFERENCES` are optional when not applicable); `change` and `project` records under `00-project-status/` use their dedicated sections in [state rules](STATE-RULES.md). Root navigation documents do not require metadata. Keep language consistent with the domain. Example (illustrative only):

````markdown
# Refund eligibility

```memory
{"id":"rule:payment-refund","type":"rule","scopes":["payment","order"],"tags":["refund"],"edges":[{"target":"capability:payment","relation":"governs"}],"routing":{"payment":{"read":"must"},"order":{"read":"optional","when":"Change affects payment refunds"}}}
```

## PURPOSE
Which business decisions this rule informs.

## KNOWLEDGE
- **R1** `[Effective]`: Refund requests within 7 calendar days of settlement are eligible for automated reversal.
- **R2** `[Pending delivery: change:chg-004]`: Partial refunds must preserve original tax proration and block duplicate reversal IDs.
- **R3** `[Exception]`: Chargeback-locked transactions cannot be refunded through self-service.
- *Prior baseline*: `wave1-rev-101` required manual finance ticket approval for all partial refunds.

## EVIDENCE
- `repo:<repository>@<revision>:<path>#<record-id>` — what this source supports.

## OPEN QUESTIONS
Material gaps only; omit if none.

## REFERENCES
- [Related canonical record](relative/path.md)
````

Required metadata: `id` (stable globally unique qualified ID), `type` (lowercase slug), `scopes` (unique lowercase slugs; empty `[]` only for domain-wide records, and **mandatory `scopes: []`** for `00-project-status/{overview,roadmap,dependencies,risks}.md`, `01-business/strategy/*`, and `01-business/glossary/*`; also use `scopes: []` for cross-product `03-product/design/{DESIGN,EXPERIENCE}.md` and cross-cutting governance rules). Optional: `tags` (unique lowercase slugs), `edges` (objects with `target` canonical ID and `relation` lowercase slug; **required non-empty targeting at least one non-status domain record** on `type: "change"`), `routing` (scope-keyed policy `read: must` or `read: optional` with nonempty `when` <=300 characters; absent policy defaults to optional with a relevance condition), `knowledge` (areas `01`–`05` only; see [ontology rules](ONTOLOGY-RULES.md)). Change and project fields are specified separately. Additional metadata is prohibited in v1 so consumers do not rely on undocumented fields. Use `scope` names consistently. A scoped record may route only to its own scopes; a domain-wide record (`scopes: []`) may explicitly route to existing scopes when applicable. `memory_graph.py --retrieve` surfaces only strategy and glossary records as mandatory `global_guardrails`; route other domain-wide records (design baselines, governance rules) `read: must` or `read: optional` to the scopes they govern, otherwise they are listed only in the scope-free catalog. IDs are never reassigned on rename; retain supersession history in the canonical text and reconcile inbound references before removal. Do not embed a project's technical graph or ontology; cite project claims through `project_memory` evidence.

In `## KNOWLEDGE` of rules, policies, requirements and capabilities, write **numbered atomic obligations (`R1`, `R2`, …)** keeping each condition, invariant, prohibition and exception separate. When an active or reopened change updates an operational rule in place, place **current and incoming target obligations first** (marking incoming clauses `[Pending delivery: change:<id>]`) and keep superseded baseline context in a subordinate note below so downstream readers never stop at outdated text. A clause backed by a `knowledge` claim cites the claim ID instead of restating its statement.

`## EVIDENCE` must contain at least one list item (`- ...`) with a qualified locator (`repo:<repo>@<rev>:<path>#<id>`, `scope:<source>#<section>`, `decision:<id>`, `unpinned:<path>#<id>`, or repository-relative path). If the source is mutable, unavailable or unpinned, explicitly record that limit. Use exact wording for human decisions when necessary. Model suggestions and repeated summaries are not independent confirmation. Never copy secrets or unnecessary personal data.

Apply the [whole-file write limits](../SKILL.md#whole-file-write-limits) and `WRITING RULES` below to all authored and compacted Markdown. Keep one canonical owner for each claim. Derived overview/roadmap/dependency/risk views link to owners rather than becoming independent ledgers.

## WRITING RULES

- REQUIRED: Maximize semantic density.
- REQUIRED: State facts directly.
- REQUIRED: Express one assertion per sentence.
- REQUIRED: Use canonical domain terms.
- REQUIRED: Make conditions and exceptions explicit.
- REQUIRED: Preserve evidence and uncertainty.
- REQUIRED: Reference canonical knowledge by ID.
- REQUIRED: Prefer short, descriptive headings.
- PROHIBITED: Introductory and transitional filler.
- PROHIBITED: Redundant explanations.
- PROHIBITED: Duplicate semantic claims.
- PROHIBITED: Remove information solely to reduce tokens.
