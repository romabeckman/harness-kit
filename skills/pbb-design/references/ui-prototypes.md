# UI prototype discovery and handoff

Use this reference for Step 9 of [PBB Design](../SKILL.md). Generate artifacts using the [UI Prototype skill](../../ui-prototype/SKILL.md) and its fidelity references. This file governs the discovery decision and package layout, not prototype construction.

## Decide what needs a prototype

Trigger assessment if scope identifies a frontend, someone requests a prototype, or discovery uncovers a concrete question a prototype helps answer. Tie each candidate to a review goal and affected `FNxx`, `PBIxx`, or `FLxx` IDs (e.g., wireframe comparing layouts, scripted prototype clarifying a handoff). Frontend scope alone never mandates generation.

- **Reuse before creating:** If an existing mockup answers the question, reuse it as evidence instead of duplicating it; reading a supplied mockup is not by itself a request to generate one. When generation is selected, pass the visual source to the generator.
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
3. **Generate:** Run [ui-prototype](../../ui-prototype/SKILL.md#generate-choose-visual-fidelity-and-behavior-separately) in explicit generate mode with destination, review scope, resolved fidelity and behavior, and any supplied visual source. Consume the generated artifact and README together. If skill invocation is unavailable, apply its linked instructions directly. Report incomplete output when either deliverable is missing.
4. **Link & index:** Ensure the generated README links to `../../PBB.md`, the entry artifact and any other needed local assets. Index each README once under `## 1. Product` in `PBB.md` and link relevant PBIs/flows by supplemental caption. Keep generated assets in the prototype directory.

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
