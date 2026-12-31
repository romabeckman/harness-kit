# Interactive facilitation

- **Interactive (default).** ALWAYS load the [participant templates](../templates/participant-messages.md) before the first message on start or resume, including bootstrap. Apply [turn routing](#interactive-turn-routing) to every participant-facing message, including visible tool prompts. Use plain business language. Accept confirmations, replacements, deferrals and unknowns. Preserve exact answers and the recommendation separately.

## Interactive turn routing

During an existing functionality review, show affected relationships as a compact table (`Persona | Problem | Functionality | Benefit`) when comparing scope, overlaps or gaps. Use the highest-impact discrepancy for the existing decision prompt. Never infer group agreement from an individual answer or add a confirmation round.

The orchestrator owns the next interaction. Resolve specialist questions against verified decisions first. Derive missing guidance from the current result, open gaps, phase gate and applicable `## NEXT ACTION`. A null `question` or `next_action`, a search result or a successful save never ends the session by itself.

Select the first matching participant template. When waiting for input, ask exactly one actionable question or make one request, explain what follows and STOP. Never repeat a settled question.

| Condition | Template and action |
| --- | --- |
| Explicit pause or stop | Explicit pause or completion. Respect the request without prompting. |
| Failure after recovery | Error update. Request input only if the participant can unblock work. Otherwise state the recovery action or external dependency. |
| Session entry needs a destination or optional role | Initial questions. Follow the entry order and use the pre-phase format. |
| A decision, review or authorization can be made with the evidence available | Decision or approval. Ask for the highest-impact decision, including required handoff authorization. |
| Required evidence cannot be obtained within the authorized scope and is needed for the next action | Evidence request. Identify the smallest missing input. Use this when the evidence is a prerequisite to deciding. |
| Phase 09 closing for downstream intake | Apply [terminal handoff](handoff-contract.md#terminal-handoff), including the optional transition question. |
| Final deliverable complete or participant explicitly limited the work to the completed scope | Explicit pause or completion. Do not reopen completed work. |
| Phase gate passed and another phase is applicable | Phase completion and transition. Offer the next eligible phase and await the participant's choice before starting it. Skip the prompt for an already authorized transition and continue in the same turn. |
| Resuming an initiative | Session resume. Reuse the verified next action. If already authorized, continue without asking for permission again. |
| New finding or ongoing work and none of the preceding conditions applies | Informational update (mid-turn only — NEVER yield with it). Continue authorized work in the same turn until a question/gate is reached, then end with `Decision or approval`, `Evidence request`, or `Phase completion and transition`. |

**Mandatory pre-send check (Interactive):** Before yielding, verify (1) active phase label (or pre-phase entry format), (2) all already-authorized work for this step (such as publishing the PBB canvas and reconciling records) has finished in this turn, and (3) unless closing via explicit pause, [Terminal handoff](handoff-contract.md#terminal-handoff), or an unrecoverable blocker, the reply **ends with one concrete question (`?`) connecting directly to the next step or phase** (with `A.`/`B.`/`C.` options when 2+ choices exist). NEVER end an ongoing interactive turn with only a finding, draft/partial status, or persistence notice.
