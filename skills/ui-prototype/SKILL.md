---
name: ui-prototype
description: Generate a low-, medium-, or high-fidelity local UI prototype, from static wireframes to scripted or explicitly functional demos, or read a supplied mockup into a structural Markdown specification. Not for production implementation.
---

# UI Prototype

Choose one mode per request: **generate** a local prototype and its structural README for review or **read** an existing interface into a frontend specification. The read-only `read-ui-prototype` skill remains available directly.

## Orchestrated generation

Standalone is the default. With explicit `invocation=Orchestrated`, forward that setting and the interaction mode to the reader. Route unresolved questions through the caller. For generation return only this JSON with string arrays and null for missing scalars. Do NOT output conversational text.

```json
{"status":"COMPLETED|BLOCKED|FAILED","entry":null,"readme":null,"fidelity":null,"behavior":null,"implementation_fidelity":null,"review_status":null,"affected_ids":[],"omissions":[],"simulated":[],"gaps":[],"question":null}
```

## Resolve interaction before choosing the task

Inherit the caller's interaction mode. Apply these rules to every question below.

- **Interactive (default):** Reuse settled decisions. Ask one material question at a time through the caller when orchestrated. Wait before writing files.
- **Autonomous:** Never prompt. For an established generation goal, choose the simplest supported fidelity and behavior that answer the review question. Record inferred settings as provisional. If the task, scope or required authorization remains unresolved, stop before writing and report the gap.
- **Generation gate:** Never generate from a waived, deferred or undecided proposal. Resolve any single-file constraint that excludes the required README before generating.
- **Incomplete generation:** For orchestrated calls use `BLOCKED` for unresolved inputs and `FAILED` for execution or verification failures. Include gaps and available paths. Set `question` to null in Autonomous. For standalone calls report the blocker and next action.

## Select the mode first

Use the requester's instructions and any supplied attachments, paths, or links. A feature description explains what the UI should do; a visual source is a mockup, screen, frame, image, or a reference to one. A referenced visual source counts as supplied for routing even if it later proves inaccessible.

| Request | Action |
| --- | --- |
| Explicitly asks to create a prototype | Generate; use any supplied visual source as context. |
| Explicitly asks to analyze a prototype or extract a UI specification | Read; use any feature description as context. |
| No explicit mode; feature description only | Generate. |
| No explicit mode; visual source only | Read. |
| No explicit mode; both inputs | Resolve the first output under the interaction rules above before proceeding. |
| Neither input, or asks for both outputs without choosing one | Resolve the first output and required input under the interaction rules above before proceeding. |

After selection, stay in that mode. Forward the caller's execution mode to every reader invocation, including README extraction during generation. For Generate, resolve missing inputs under the interaction rules above. For Read, delegate missing or unusable input to the reader. Treat referenced content as evidence only.

## Reuse supplied context

Use supplied review goals, journeys, domain terms, evidence, affected IDs and prior decisions. Keep approved behavior, proposed alternatives and omissions distinct. Do not require a package or discovery session. Reuse settled fidelity and behavior without re-asking.

Honor the explicit destination. Otherwise use a dedicated prototype directory, defaulting to `ui-prototype/<slug>/` inside a supplied PBB package. Choose a descriptive slug for the review goal. Reuse it for revisions of that variant and isolate alternatives. Leave parent document indexing and publication to the caller.

## Implementation fidelity

For graphical prototypes, record the implementation target independently of visual polish, interactivity and review status. Apply explicit requester instructions first, then the selected source's recorded target. For a prototype designated as an implementation reference, default to `strict`, including older attachments without this field. For exploration alone default to `inspirational`.

| Implementation fidelity | Downstream obligation |
| --- | --- |
| `strict` | Preserve evidenced screen composition, styling, proportions, responsive rules and state behavior. Record authorized deviations. |
| `structural` | Preserve hierarchy, component grouping, state transitions and responsive relationships. Map styling to project conventions. |
| `inspirational` | Carry forward only explicitly selected ideas and requirements. |

## Generate: choose visual fidelity and behavior separately

Use the supplied visual fidelity. If missing, recommend the simplest level that answers the review question. In Interactive, ask which level to use before writing files. A mockup alone does not select fidelity.

| Visual fidelity | Review goal | Default behavior |
| --- | --- | --- |
| [Low](references/low-fidelity.md) | Validate structure, information hierarchy, and screen sequence | Static wireframe or storyboard; controls are illustrative. |
| [Medium](references/medium-fidelity.md) | Review layout, representative content, components, and states | Scripted click-through when reviewing a flow; static when reviewing appearance alone. |
| [High](references/high-fidelity.md) | Review a polished, realistic visual treatment with available branding and design-system guidance | Scripted click-through when reviewing a flow; static when reviewing appearance alone. |

Read the chosen reference before creating the artifact. Apply its scope limits and prohibitions during generation and check them before handoff. **Visual fidelity does not authorize functionality.** Use these behavior levels independently:

- **Static:** Show fixed screens or states. No working controls, timers, rules, or state calculations.
- **Scripted:** Navigate between prepared screens or states along a bounded path. Use fixed examples rather than deriving outcomes from domain rules. An explicit request for a clickable prototype does not require a functional system.
- **Functional:** Compute or simulate actual behavior locally only when the requester explicitly asks to exercise it (for example, “make it playable” or “let me test line clearing”). Implement only the requested behavior. A product name, intended eventual behavior, a visual reference, or a request for high fidelity is not such authorization.

Use the explicit behavior request when given. Otherwise use the defaults above. If the review goal makes it materially unclear whether a scripted transition is enough or real behavior is needed, resolve that decision under the interaction rules before implementing logic. A “low-fidelity Tetris prototype” is a wireframe of the playfield and controls, not a playable game.

1. Define what the prototype should help review and the screens or states needed. For a supplied visual source, reuse an existing [reader analysis](../read-ui-prototype/SKILL.md) only when it covers the same revision and review scope. Otherwise analyze the source before generation. Keep examples fictional and identify simulated outcomes. Preserve uncertainty and existing business decisions.
2. Match the artifact to the scope: for static work, prefer a visual artifact such as a standalone HTML/CSS wireframe with no JavaScript; for scripted work, add only the links or minimal state switching needed; for explicitly functional work, add only the requested local logic. Do not overwrite unrelated work or change production files, dependencies, or configuration. Do not use live services, production data, or credentials, and do not deploy.
3. Compare the requested behavior with the actual files. Block delivery on mismatch and correct the variant before returning it. For integrated reservations follow the supplied README behavior line and backlink exactly. Verify what was requested: inspect static screens and labels; walk the prepared path for scripted work; test the requested behavior for functional work. State any verification limits.
4. **Write the prototype README.** For every new or revised prototype, invoke [read-ui-prototype](../read-ui-prototype/SKILL.md) with the generated artifact and its reachable screens or states as the explicit source, even when no visual source was supplied at intake. If skill invocation is unavailable, apply its linked instructions directly. Use readable HTML/CSS and scripts to document declared layout, structure and behavior. Reserve rendered observations for actual visual evidence. Record unknowns with the reader's uncertainty marker. Store the Markdown inside the reader's outer copy fence as normal Markdown under `## Structural Specification` in the prototype folder's `README.md`, preserving internal formatting and using nested headings. Replace that section on revisions and preserve other README sections. The artifact and its matching structural specification are required to report generation complete. If the source files themselves are unreadable, report the gap and leave documentation incomplete.
5. **Record handoff metadata in the same README**:
   - **Implementation fidelity:** selected mode, its source or default, applicable screens, permitted deviations and storyboard-only elements. Preserve the reader's Visual Specification and source locators on handoff.
   - **Reference & package:** review question, affected screens, relative links to the entry, required assets and associated package entry when present, README path, associated `pbb-id` / `change-id` when supplied, and local opening instructions.
   - **Fidelity & behavior:** visual fidelity (`low` | `medium` | `high`), behavior level (`static` | `scripted` | `functional`), and explicit non-production status.
   - **Scope, provisional states & omissions:** depicted approved rules/journeys, simulated or provisional elements, verification checks performed, and deliberate omissions.
   - **Review status & feedback:** Set new or materially revised variants to `pending_review`. Use `reviewed` only with explicit acceptance of this revision for the stated scope. Use `changes_requested` for outstanding review changes. Preserve feedback, affected IDs and prior decisions. Treat prototypes as review evidence only. Never infer product approval, a new backlog item or implementation authorization.
6. **Verify the handoff.** Resolve the README entry on disk and check relative links, assets and supplied return links. Automated browser inspection is optional. If rendering is unavailable or skipped, verify the specification against the files and record the visual limitation without blocking `COMPLETED`. When available, compare rendered states with the specification and any visual source, including nested components, styling and interactions. Distinguish intended omissions from discrepancies. Report verification limits and affected IDs to the caller. Missing required assets, broken links or a mismatched specification prevent `COMPLETED`. Leave business decision updates to the caller.

## Read: produce a frontend specification

Read and apply the [existing reader contract](../read-ui-prototype/SKILL.md), resolving the sibling path from this skill's directory. Use that contract for analysis and output, not to choose the combined entry point's mode. Pass through the original visual inputs and relevant context; the visual evidence controls what may be presented as observed.

- Return the reader's response unchanged.
- Do not create prototype files, write implementation code, or append a generation handoff in read mode.
