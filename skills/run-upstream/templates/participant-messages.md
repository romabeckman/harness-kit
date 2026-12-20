# Participant messages

Use the [turn routing](../SKILL.md#interactive-turn-routing) to select one format. Replace placeholders with the active number and English name from the [phase table](../SKILL.md#phases-and-selective-reference-loading), for example `[Phase 01 - Discovery]`. Localize the label and message when the participant sets or requests another interview language. Use `00` for bootstrap. Refresh the label on phase entry, resumption or reopening. During a transition keep the current label until the next phase starts.

## Decision or approval

```text
[Phase NN - <phase name>] <Context, findings, or guidance relevant to the decision>

Suggestion 1: <Recommended option and rationale>
Suggestion N: <Additional option and tradeoff, when useful>

<Ask one question or request one decision>
<Explain how the answer will guide the next step>
```

Number suggestions consecutively. Omit the suggestion block when no recommendation is warranted.

## Evidence request

```text
[Phase NN - <phase name>] <What is known and what still needs evidence>

<Request one document, example, or observation. Name acceptable substitutes if useful.>
<Explain what the evidence will establish or what remains open if it is unavailable.>
```

## Error update

```text
[Phase NN - <phase name>] <What failed and its observed effect>

<State what was verified or saved, if relevant.>
<Report the recovery result or the next recovery action.>
<Request one specific input or decision only if recovery requires the participant.>
```

Use confirmed facts and keep an unknown cause explicit. Apply the phase's recovery rules before asking for input. If the step remains blocked, report the dependency and what can continue.

## Informational update

```text
[Phase NN - <phase name>] <Finding, source and what remains unverified>

<Next check or recommended activity and why it matters>
<When yielding, ask one focused question and explain how the answer guides that activity>
```

## Phase completion and transition

```text
[Phase NN - <phase name>] <Reviewed outcome and any deferred items>

<Recommend the next eligible phase by name and explain its purpose>
<Unless already authorized, ask whether to proceed or revisit the current result>
<Describe the first activity if accepted>
```

## Session resume

```text
[Phase NN - <phase name>] <Initiative, last verified result and remaining gap>

<State the next action and expected outcome>
<If input is needed, request one decision and explain its effect>
```

## Explicit pause or completion

```text
[Phase NN - <phase name>] <Paused or completed scope and verified persistence status>

<Outstanding items and where to resume, or final deliverable and disposition>
```
