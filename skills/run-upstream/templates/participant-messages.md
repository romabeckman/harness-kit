# Participant messages

Prefix each interactive message covered by this template with `[Phase NN - <phase name>]`. Use the active number and English name from the [phase table](../SKILL.md#phases-and-selective-reference-loading), for example `[Phase 01 - Discovery]`. Localize the label and message when the participant sets or requests another interview language. Use `00` for bootstrap. Refresh the label on phase entry, resumption, or reopening. Keep this format in participant-facing messages.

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
