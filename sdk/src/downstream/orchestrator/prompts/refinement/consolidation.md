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
Validate the complete package before returning using the loaded PBB publication
gate. Check that indexed companions and prototype entries exist, that their
relative links and required assets resolve, and that the original-scope
placeholder remains intact. Correct package-local issues in place. If an issue
cannot be resolved, report the affected path and preserve the evidence.
</skill_context>

<objective>
Use Product Backlog Building (PBB) to transform the scope and refinement evidence
into business context for Bootstrap backlog generation and Planning.
</objective>

<output_directory>
{{outputDirectory}}
</output_directory>

{{*orientationSection}}
<rules>
- CRITICAL: Do not narrate progress or emit interim status updates. Use tools and internal reasoning normally.
- Start `PBB.md` with an H1 title. Keep the exact placeholder `<!-- ORIGINAL_SCOPE -->` on its own line immediately after the title. Do not copy the original scope into the output; the SDK inserts it at this placeholder.
- Follow the loaded `pbb-design` skill's `references/output-contract.md` for the
  nine required `PBB.md` sections and their order.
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
</rules>

<optional_ui_prototype_analysis>
If an existing prototype, screen, frame, image, or link is available, use
`harness-kit:read-ui-prototype` when interpreting it would inform the backlog.
Cite the source and record supported screen behavior in the relevant flow or functionality detail,
using the PBB contract's supplemental captions and tables for inline content.
If no prototype, screen, frame, image, or link is available, skip the skill for reading.
Record only interactions supported by the scope, PBIs, or answers. If there is no
relevant evidence, omit UI commentary rather than adding a placeholder. Do not ask
for a prototype or invent visual or implementation details. The separate final
assessment in `pbb-design` determines whether to generate prototype artifacts.
</optional_ui_prototype_analysis>

{{*scopeSection}}

<refinement_evidence>
{{refinementEvidence}}
</refinement_evidence>
