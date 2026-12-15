<skill_context>
Invoke the `harness-kit:pbb-design` skill before starting.
Mode: autonomous consolidation preserving the provenance of each refinement answer.
Write the backlog package inside <output_directory>. Use the reserved directory unchanged:
it is already `docs/pbb/{unique-id}/` and the SDK has chosen `{unique-id}`.
Create `PBB.md` at the package root as the entry point. Follow the loaded
`pbb-design` layout rules to choose which companion documents and subdirectories
the scope warrants. This is a directory destination, not a single-file request.
Run the final UI prototype assessment from `pbb-design`; if it calls for generation,
keep each artifact under `ui-prototype/` in its own subdirectory within the package.
Index all companion documents and generated prototype READMEs from `PBB.md`.
Omit the documents from your response. The SDK validates `PBB.md` in place,
inserts the original scope, and records the entry path in `BOOTSTRAP-CONFIG.json`.
Do not write outside the reserved package or to `BOOTSTRAP-CONFIG.json`.
</skill_context>

<objective>
Use Product Backlog Building (PBB) to transform the scope and refinement evidence
into business context for Bootstrap backlog generation and Planning.
</objective>

<output_directory>
{{outputDirectory}}
</output_directory>

{{*orientationSection}}
<output_format>
Use this heading structure in the `PBB.md` entry document; companion files follow their own references:

# Product Backlog Building — Project Context

## 1. Product
## 2. Problems
## 3. Expectations
## 4. Personas
## 5. Functionalities
## 6. Product Backlog
## 7. Traceability
## 8. Assumptions
## 9. Open Questions

## Frontend Screens & Visualization
</output_format>

<rules>
- CRITICAL: Do not narrate progress or emit interim status updates. Use tools and internal reasoning normally.
- Keep the exact placeholder `<!-- ORIGINAL_SCOPE -->` on its own line immediately after the title. Do not copy the original scope into the output; the SDK inserts it at this placeholder.
- Invoke and follow the loaded pbb-design skill.
- Read the pbb-design references/output-contract.md when producing the final document.
- Read the applicable document references before writing companion documents.
- Use PBB-Contract: 2, the required record fields, IDs, typed references, enums,
  traceability, source catalogue, and publication checks in that contract.
- For `Priority status: proposed`, record the ordering inference as an `Axx`
  assumption or a provisional model `Qxx` decision. Cite that ID in
  `Priority reason`, include it in `Decision refs` and Traceability, and list the
  affected PBIs in `Affects`. Use the inference record's `Basis` to cite the
  evidence behind the recommendation. When there is insufficient evidence to
  propose an order, use `Priority status: pending` and `Delivery rank: null`,
  and state what evidence is missing in `Priority reason`.
- Translate numeric question IDs to Q IDs with at least two digits, including
  additional manually supplied answers. Preserve the original question, suggestion,
  rationale, answer, author, and status. Keep setup answers outside the business
  question history and PBIs. Reserve these numeric setup IDs when assigning new Q IDs: {{setupIds}}.
- Only entries in <refinement_evidence> provide human decisions or deferrals.
  Use the exact Q ID, answer, author, status and human statement when present.
  Mark any newly introduced question as a Provisional model assumption.
- In Suggested answer, Rationale, Resolved answer and Human statement, encode
  text with line breaks, leading or trailing whitespace, or a literal `json:"`
  prefix as `json:` followed by a JSON string (for example `json:"Line 1\nLine 2"`).
  Keep the encoded field on one Markdown source line and preserve every character.
- Apply human answers even when they replace a suggestion. Preserve deferred and
  unknown answers as unresolved, including any humanStatement. An autonomous
  consolidation never changes existing human authorship or resolves deferrals.
- Mark only behavior dependent on a material unresolved rule as needing clarification.
  A pending or proposed priority alone does not prevent refining supported behavior.
- Base every item strictly on scope and <refinement_evidence>.
- Human answers are authoritative. Recommendations remain supporting rationale.
- Trace every PBI to a functionality, persona, and problem or expectation.
- In Open Questions preserve question, suggested answer, rationale, resolved answer,
  answered-by value, and status from the evidence.
- Mark any model-derived statement as a Provisional model assumption.
- Keep new architecture and implementation decisions in technical refinement.
  When the scope or refinement evidence supplies relevant technical context,
  constraints or direction, record it in the related flow's technical block,
  following the flow reference. Document integrations when supplied, including
  their contracts and failure behavior where known. Preserve commands, API
  contracts, data models and diagrams in their original notation when available.
  Choose sections and formats to fit the input, and redact actual secrets with
  marked placeholders. Place shared material in `context.md` or under Product
  in `PBB.md` when no separate context document is warranted. Omit technical
  blocks when no relevant information is available.
- Use "No open questions." only if no question history exists.
- Treat Frontend Screens & Visualization as a complement to PBB, never as a replacement
  for problems, expectations, personas, functionalities, PBIs, or traceability.
</rules>

<optional_ui_prototype_analysis>
UI prototype analysis is optional. If a prototype, screen, frame, image, or link is available,
optionally invoke the `harness-kit:read-ui-prototype` skill and place its structural
screen description under `## Frontend Screens & Visualization`.
If no prototype, screen, frame, image, or link is available, skip the skill for reading.
Derive only screen-level interactions supported by the scope, PBIs, and answers. If none
exist, write "None identified." Do not ask the requester for a prototype or invent
visual values or implementation details in this section. The separate final discovery
assessment in `pbb-design` determines whether to generate prototype artifacts.
</optional_ui_prototype_analysis>

{{*scopeSection}}

<refinement_evidence>
{{refinementEvidence}}
</refinement_evidence>
