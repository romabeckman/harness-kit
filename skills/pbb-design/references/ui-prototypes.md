# UI prototype discovery and handoff

Use this reference for Step 9 of [PBB Design](../SKILL.md). Generate artifacts using the [UI Prototype skill](../../ui-prototype/SKILL.md) and its fidelity references. This file governs the discovery decision and package layout, not prototype construction.

## Decide what needs a prototype

Trigger assessment if scope identifies a frontend, someone requests a prototype, or discovery uncovers a concrete question a prototype helps answer. Tie each candidate to a review goal and affected `FNxx`, `PBIxx`, or `FLxx` IDs (e.g., wireframe comparing layouts, scripted prototype clarifying a handoff). Frontend scope alone never mandates generation.

- **Reuse before creating:** If an existing mockup answers the question, reuse it as evidence instead of duplicating it; reading a supplied mockup is not by itself a request to generate one. When generation is requested or decided from a visual source, run `read-ui-prototype` first to produce a structural Markdown specification.
- **Required disposition:** Record `not needed` (waived with explicit justification), `reuse existing evidence`, `generate`, or `pending/deferred` with its basis. Never treat a waived or deferred prototype as executed validation.
- **For each prototype to generate, establish:**
  1. Review objective/question, screens or journey in scope, and relevant evidence and record IDs.
  2. Visual fidelity (`low`, `medium`, `high`) and behavior level (`static`, `scripted`, `functional`) **independently** — recommend the simplest combination answering the question. **PROHIBITED:** infer functional authorization from visual fidelity or product requirements.
  3. Approved behaviors to depict, provisional options, and deliberate omissions. Use fictional data only; **PROHIBITED:** real services, credentials, or deployment.
- **Interactive mode:** Reuse explicit instructions and settled decisions. If a prototype is recommended but not yet requested/decided, ask whether to generate it with recommendation and affected scope; ask remaining material questions (e.g., fidelity) one at a time, allowing accept, replace, defer, or unknown. **PROHIBITED:** generate artifacts for a deferred or unknown proposal.
- **Autonomous mode:** Do not prompt. Act only on an explicit request or grounded review need with sufficient scope and no conflict with existing decisions. Mark model-selected fidelity and behavior as provisional and pass chosen settings explicitly to the generator so it does not re-ask. If purpose/scope cannot be grounded or a material decision is unresolved, record the gap and next action instead of guessing. Never treat a model recommendation as confirmed requirement or functional authorization.

## Generate and package

1. Resolve the PBB package directory first via normal naming/revision rules; create `ui-prototype/` only when generating a prototype (never share one prototype directory across different PBB packages).
2. Assign a unique descriptive slug per review goal, journey, or comparison variant under `docs/pbb/{unique-id}/ui-prototype/{prototype-slug}/`. Keep related screens of one prototype together; reuse the slug when revising the same prototype instead of replacing a distinct variant.
3. **Visual source supplied:** Run `read-ui-prototype` against the visual source and save its outer copy-block contents (preserving internal code fences) as `README.md` in the prototype directory. Preserve component tree, internal elements, layout, visible states, interactions, content, navigation, responsive observations, and semantic style descriptions; retain uncertainty markers without inventing unsupported details. (`read-ui-prototype` outputs the Markdown specification, not HTML.)
4. **Generate HTML:** Run `ui-prototype` in explicit `generate` mode with destination, review scope, resolved fidelity & behavior, original visual source (when present), and reader `README.md` as context. Create HTML entrypoint (normally `index.html`) and required local assets without overwriting the reader-generated `README.md` (when no visual source exists, use the generator's normal `README.md` handoff without invoking the reader). If a skill is uncallable, apply its linked local instructions and matching fidelity reference directly. Never report a proposal/handoff note without generated artifacts as a created prototype.
5. **Link & index:** Ensure `README.md` links back to `../../PBB.md`, the HTML entrypoint, and any unreached local assets. For a visual-source prototype, keep the reader specification as the main `README.md` body and append only needed navigation/handoff metadata (review goal, linked PBB IDs, fidelity, behavior level, open assumptions, how to view locally, verified/omitted items). Index each `README.md` once under `## 1. Product` in `PBB.md` and link it from relevant PBIs/flows via supplemental caption. Keep all generated files and assets inside that prototype directory.

```text
docs/pbb/{unique-id}/
├── PBB.md
└── ui-prototype/
    ├── checkout-layout/
    │   ├── README.md
    │   └── index.html
    └── shipping-error-flow/
        ├── README.md
        └── index.html
```

- **Non-authority & feedback:** A prototype is supporting discovery evidence, never authoritative for product rules, an automatic implementation PBI, or proof of approval. Apply substantive findings to existing PBB records and recheck acceptance, `Decision refs`, priorities, and `Refinement state`. For `pending`, `deferred`, or `not needed`, record disposition and next action in `PBB.md` with zero unresolvable links.
- **Single-file caller constraint:** If a caller requires a single-file deliverable, do not silently emit extra files — record the prototype decision/scope inside `PBB.md`. If the same request explicitly demands both single-file output and a generated artifact, resolve the conflict in interactive mode or record it unresolved while preserving the backlog in autonomous mode.
