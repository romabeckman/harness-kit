# Shared PBB package writer

Use Python 3.10+ from either caller. Keep inputs outside the staging directory. No SDK or memory service required.

- `python pbb_package.py write <projection.json> <fresh-directory> [--assets <staged-assets>] [--sdk]` serializes, checks and publishes one working package. Existing directories are never replaced.
- `python pbb_package.py check <directory> [--sdk]` checks files in place without writing. Use `--sdk` only for SDK drafts before original scope insertion.
- Success (exit 0): `{"status":"COMPLETED","entry":"<path>/PBB.md","gaps":[]}`. Failure (exit 1): `{"status":"BLOCKED","entry":null,"gaps":["<reason>"]}`. Do NOT output conversational text.

## Projection

Use [course.json](../tests/course.json) as the minimal complete example. Follow the [document contract](../references/output-contract.md) for field names, values, provenance and semantics. Use actual JSON arrays for ID lists, integers for known ranks and steps, null for unknown scalars. The writer derives traceability and the companion index. Preserve record order and assigned IDs.

| Key | Value |
| --- | --- |
| title, complexity | H1 text and complexity level with grounded rationale |
| product | Intent, In scope, Boundaries and Sources. Sources maps S IDs to locators or excerpts. |
| records | Ordered array of objects with id, title, fields and optional detail (supplemental Markdown) |
| detail | Optional Product Markdown for scope qualifications, dispositions and other supplemental evidence |
| companions | Optional mapping from package-relative path to an object with description and either inline Markdown content or a corresponding file in the staged assets tree |

Alternatively supply a completed initiative retrieval directly. Place the document metadata (all keys above except records) in one record's `content.pbb`. For each projected entity put its record object in `content.pbb`. Omit that member for unrelated records. Records with `content.retired: true` are excluded even if a historical mapping remains. Reconcile active references to retired IDs before publication. No discovery or ID assignment is performed. Verify scope, selected/deferred items, revision and complete mapping in the caller before publication.

Stage local dependencies at their package-relative paths under `--assets`. For a generated variant include `ui-prototype/<slug>/README.md` in companions, the README in staging with the [generator specification](../../ui-prototype/SKILL.md#generate-choose-visual-fidelity-and-behavior-separately) and links to `../../PBB.md` and its local HTML entry, and the referenced assets in staging. Never stage unrelated files. Keep business publication and final location rewriting in Business Memory.

The checker covers structural invariants and local file targets. Apply the document contract's remaining checks separately, including anchors, visual verification, semantic completeness and authorization. A passing check alone never authorizes handoff.
