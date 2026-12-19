
# Discovery records and semantic routes

Use [document contract](DOCUMENT-CONTRACT.md) for metadata, evidence, size and identity. Create a record only for reusable knowledge with a stable owner. Keep provisional initiative details in the change. Reuse existing records before splitting. Never pre-create empty folders.

| Owner | Record type and responsibility |
| --- | --- |
| 01-business/organization, business-model | `organization` responsibilities and authority, `business-model` value channels and costs |
| 01-business/stakeholders, customers | `stakeholder` decision rights, `customer` segments and context |
| 01-business/problems, opportunities | `problem` observed pain, frequency, causes and workarounds, `opportunity` potential improvement independent of solution |
| 01-business/outcomes, metrics | `outcome` desired change in behavior or performance, `metric` formula, unit, source, owner, cadence and limitations |
| 01-business/constraints | `constraint` external limits and applicability. Link existing rules and policies. |
| 02-processes/<scope> | `process` current and future states, events, decisions and exceptions. Split by responsibility only when needed. |
| 03-product/personas, jobs-to-be-done | `persona` reusable actor profile, `job` motivation and desired progress. Link product briefs instead of copying them. |
| 03-product/research, experiments, feedback | `research` evidence synthesis, `experiment` reusable method and observations, `feedback` attributed findings |
| 05-knowledge/validated-learnings | `learning` verified transferable findings and boundaries. Reuse lessons-learned for the same finding. |

Use matching type prefixes for new IDs. Keep global strategy in strategy/ and wave targets in the change or roadmap. These are document types, not new ontology entity kinds. Preserve claim evidence and authority rules. Never mark a hypothesis effective.

## Mapping

Use document edges only with existing endpoints. Link problem to outcome via `affects`, opportunity to problem via `addresses`, outcome to metric via `measured-by`, experiment to opportunity via `tests`, capability to opportunity via `realizes`. Link applicable actors, processes and evidence via `involves`, `depends-on` and `informed-by`. Avoid redundant inverse edges. No inferred transitive approval.

- Digest points to Macro. Macro indexes global and shared records plus scope routes. Every local record must resolve through its scope graph. Never duplicate local bodies or nodes at root for visibility.
- Scope graphs retain typed refs and incident edges. Use conditional routing for relevant optional records. Reserve must reads for binding context. Missing optional material alone cannot block work.
- Link each decision-critical document directly from the active change with a meaningful relation. Initiative Graph derives forward and reverse document links from these edges. Do not attach unrelated records or traverse all scopes. Inspect affected phases after drift before reopening.
- Project Federation derives `business_refs` lookup candidates from explicit change project assignments and direct domain links. Scope queries aggregate active initiatives. Change queries isolate the requested initiative. A candidate is not proof of implementation.
- Resolve the selected project's repository and revision before matching these IDs against Nano [business references](../../project-memory/references/DOCUMENT-TEMPLATE.md#business-references). Intersect with the chosen change and verify the feature mapping in delivery evidence. Missing or ambiguous ownership stays unresolved. Never infer identity from a matching filename.
- After authorized writes regenerate and check the affected indexes. Verify each new ID in Macro or its scope, direct initiative links for affected changes and project matches only where evidence exists.
- Run `memory_graph.py <business-root> --coverage` to check persisted graph reachability. Add `--project-docs project:<id>=<absolute-docs-path>` once per accessible project to compare its Nano `business_refs` against verified project/change candidates. Missing external checkout reports `UNAVAILABLE_NANO_GRAPH`, not a broken ID. Coverage establishes declared routing and referential integrity, not business relevance or absence of mistaken source claims.

Apply the [knowledge lifecycle](KNOWLEDGE-LIFECYCLE.md) when routing provisional or historical documents.
