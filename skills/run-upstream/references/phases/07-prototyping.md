# Phase 07 — Prototyping

Apply the [phase contract](../phase-contract.md). Require a UI request, relevant visual evidence, a review question, or scope sufficient to assess applicability. Accept standalone journeys. Use supplied constraints, prior decisions and affected record IDs when available.

## Decide before generating

1. Define the question, target screens or journey, affected IDs and evidence. Frontend scope triggers assessment only. An explicit request to analyze or compare calls [read-ui-prototype](../../../read-ui-prototype/SKILL.md) directly. Return findings without generation.
2. Select exactly one disposition for each candidate.

| Condition | Disposition and action |
| --- | --- |
| An authorized decision waives prototyping | `waived` with reason and decision evidence. No generation. |
| No relevant review question or UI scope | `not_needed` with reason. No generation. |
| Existing evidence answers the question | `reused_evidence` with locator. Use the reader for visual interpretation when needed. Respect explicit requests for a new variant. |
| Scope, authorization or material choice unresolved | `deferred` with impact and next action. Preserve any explicit deferral. No generation. |
| Grounded goal and sufficient scope | Apply the generation gate below. Use `generated` only after successful verification. |

3. In Interactive, reuse settled decisions. If generation is recommended but undecided, return the recommendation, reason and affected scope for a decision. Resolve one remaining material choice at a time. In Autonomous, proceed only on explicit request or grounded review need consistent with prior decisions. Label model-selected settings provisional. Never count a waiver, deferral or recommendation as validation.

## Generate and review

1. Honor an explicit behavior as a ceiling. If undecided in Interactive mode, use the [behavior choice](../../templates/participant-messages.md#prototype-behavior) before generation. For early integrated variants preserve the current phase, milestone and pending question in both attachment and semantic checkpoints. Record the variant for later review. Only apply M07 transitions when Phase 07 is active.
2. Use the [generator's fidelity and behavior contract](../../../ui-prototype/SKILL.md#generate-choose-visual-fidelity-and-behavior-separately). Select the simplest adequate combination. Require explicit functional authorization. Respect caller output restrictions before writing.
3. Pass the goal, journey, evidence and visual source, approved vs. proposed behavior, omissions, settings, variant and authorized destination to `ui-prototype`. Use `invocation=Orchestrated` and inherited interaction mode with both specialists. Relay unresolved questions through the caller. Preserve partial results and propagate failures. NEVER write prototype HTML or a summary-only `README.md` directly bypassing `ui-prototype` and [read-ui-prototype](../../../read-ui-prototype/SKILL.md).
4. Require `README.md` to embed `## Structural Specification` produced by [read-ui-prototype](../../../read-ui-prototype/SKILL.md) (detailing layout, visual specification, component tree, flows and gaps) before presenting the prototype for review or completing M07. Reuse the verified structural specification from the generator for that revision and scope. For outstanding visual discrepancies, request targeted comparison from the reader. Return discrepancies and affected criteria. Revise the same variant only on a material correction request. A conflicting business proposal needs a separate decision before changing accepted behavior.

### Browser unavailable

On first presentation or resume, check for explicit human review of the current revision and scope first. A participant who viewed and approved the layout satisfies visual review. Record `reviewed` in both the change `## UPSTREAM CHECKPOINT` and the published prototype's `README.md` (`review_status`, via `business-memory` in integrated mode) and proceed to the checkpoint without requesting another approval, screenshot or browser retry. If browser access alone previously blocked verification, finish the [file checks](../../../ui-prototype/SKILL.md#generate-choose-visual-fidelity-and-behavior-separately) on the same revision and clear that blocker. Layout approval covers only the reviewed scope.

For outstanding corrections preserve `changes_requested` in both the checkpoint and the prototype `README.md`. For an unreviewed revision keep `pending_review` and follow the steps below. A structural check or permission to run development cannot count as visual approval.

- In Interactive mode, after verifying the published entry in integrated mode or the standalone entry in isolated mode, use the [decision or approval template](../../templates/participant-messages.md#decision-or-approval) to share its exact path and identify the revision under review. Name the journeys or states to check. Ask the participant to open that revision and either approve it or report corrections. If the participant cannot open it, record the unresolved review dependency.
- Record the participant's observations as human evidence for that revision. If review is outstanding in Autonomous mode, record the next action without prompting.

Require the structural specification and verified published locators before completing M07. While either is missing, keep the phase blocked and retain the approval for reuse when verifying the same revision.

## Result

Return `prototype` changes with `content` keys `goal`, `scope`, `disposition`, `reason`, `findings`. For generated variants include `fidelity`, `behavior`, `implementation_fidelity`, `review_status`, `simulated`, `omissions`, entry and README locators in artifacts and structural evidence. For analysis only, return `review` with goal, scope and findings. Complete only when the requested decision or inspection is documented and any requested generation has a verified entry and specification. Keep stakeholder review distinct from artifact completion.

## Integrated checkpoint

Apply this mapping after the [publication procedure](../memory-integration.md#prototype-publication) when a new artifact is involved. Record disposition and evidence in the semantic result. For multiple candidates, keep the phase open while a required candidate is pending. Preserve unaffected verified references.

| Disposition or outcome | Phase status and checkpoint action |
| --- | --- |
| `not_needed` | Set `skipped` with rationale in Notes. Use `Prototype: none` if no applicable prototype exists. Retain the last milestone. |
| `waived` | Set `skipped`, record `Prototype: waived (<justification>)` and `M07 (waived)`. |
| `reused_evidence` | Use `completed` and `M07` only when a verified `reviewed` prototype locator covers the current scope. If other verified evidence suffices to skip generation, set `skipped` with its locator and rationale in Notes. If evidence still needs review, set `awaiting_review`. |
| `deferred` | Set `deferred` for a postponed review or variant. Use `awaiting_review` for a present decision on an available proposal or artifact. Keep the decision or reopening condition in `NEXT ACTION`. |
| `generated` | Set `awaiting_review` and `M07 (partial)` after verifying the published locator. Set `completed` and `M07` after explicit review of that revision. Keep corrections pending until reviewed. |
| Required publication or evidence blocked | Record the verified partial result, preserve prior locators, and set `blocked` with the recovery action. Use `M07 (partial)` when checkpointing this phase. |
