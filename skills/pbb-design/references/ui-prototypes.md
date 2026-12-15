# UI prototype discovery and handoff

Use this reference for the final discovery step in [PBB Design](../SKILL.md). Use the [UI Prototype skill](../../ui-prototype/SKILL.md) and its fidelity references to generate an artifact. This reference owns the discovery decision and package layout, not how to build the prototype.

## Decide what needs a prototype

Run the assessment if the scope identifies a frontend, someone requests a prototype, or discovery finds a concrete question that a prototype could help answer. Tie each candidate to a review goal and the affected `FNxx`, `PBIxx`, or `FLxx` records, as applicable. For example, a wireframe can compare two layouts, or a scripted prototype can make a proposed handoff understandable. Frontend scope alone does not justify generating an artifact. If an existing mockup answers the question, reuse it as evidence instead of creating a duplicate; reading a supplied mockup is not a request to generate one.

Record the disposition and its basis: **not needed**, **reuse existing evidence**, **generate**, or **pending/deferred**. For each prototype to generate, establish:

- The question or review objective, the screens or journey in scope, and the relevant evidence and record IDs.
- The visual fidelity (low, medium, high) and the behavior level (static, scripted, functional) separately. Recommend the least elaborate combination that answers the question. Never infer authorization for functional behavior from design fidelity or product requirements.
- Which approved behaviors can be depicted, which options are provisional, and what the prototype intentionally omits. Use fictional data and never include real services, credentials, or deployment.

In interactive mode, reuse explicit instructions and settled decisions. If a prototype is recommended but not requested or decided, ask whether to create it and show the recommendation and affected scope. Ask any remaining material question one at a time (for example, fidelity if not already supplied), allowing acceptance, replacement, deferral, or unknown. Do not create an artifact for a deferred or unknown proposal.

In autonomous mode, do not prompt. Act on an explicit request or a grounded review need with sufficient scope and no conflict with existing decisions. Record model-selected fidelity and behavior as provisional. Pass the chosen settings explicitly to the generator so it does not ask again. If the purpose or scope cannot be grounded, or a material decision is unresolved, record the gap and next action instead of guessing. Never convert a model recommendation into a confirmed product requirement or authorization for functional behavior.

## Generate and package

1. Resolve the PBB package directory first, using the normal naming and revision rules. Create its `ui-prototype/` directory only when a prototype is generated. Do not put artifacts from different PBB packages in a shared directory.
2. For each distinct review goal, journey, or comparison variant that needs its own artifact, use a descriptive, unique slug and target `docs/pbb/{unique-id}/ui-prototype/{prototype-slug}/`. Keep related screens that form one prototype together. Reuse the slug when revising the same prototype; do not replace a different artifact or variant.
3. Run `ui-prototype` in explicit **generate** mode with the destination, review scope, resolved fidelity and behavior, and source references. When it is not callable as a skill, apply the linked local instructions and matching fidelity reference directly. A proposal or handoff note without a generated artifact must not be reported as a created prototype.
4. Give each generated prototype a `README.md` linking back to `../../PBB.md` and to the entry artifact and any assets not already reachable from it. Include the review goal, linked PBB IDs, fidelity, behavior level, open assumptions, how to view it locally, and what was verified or omitted. Index each `README.md` once under Product in `PBB.md` and link it from the relevant PBI or flow with a supplemental caption. Keep all generated artifact files and local assets under that prototype directory; the README is the entry for navigating them.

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

A prototype is supporting discovery evidence, not the source of truth for product rules, an implementation PBI by default, or proof of human approval. Apply substantive findings to the existing PBB records, then recheck acceptance, decision references, priorities and readiness as affected. If generation is pending, deferred, or not needed, record the disposition and next action where relevant in `PBB.md`; do not add artifact links that do not resolve.

If a caller explicitly requires a single-file deliverable, do not silently produce additional files. Capture the prototype decision and scope inside `PBB.md`. If the same request explicitly requires a generated artifact too, resolve that conflict in interactive mode or record it as unresolved and preserve the backlog in autonomous mode.
