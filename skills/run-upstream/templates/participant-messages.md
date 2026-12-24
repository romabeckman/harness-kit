# Participant messages

Use the [turn routing](../references/interactive.md#interactive-turn-routing) to select one format. After session entry, replace placeholders with the active number and English name from the [phase table](../SKILL.md#phases-and-selective-reference-loading), for example `[Phase 01 - Discovery]`. Localize the label and message when the participant sets or requests another interview language. Use `[Phase 00 — Preparation]` or `[Etapa 00 — Preparação]` in Portuguese. Refresh the label on phase entry, resumption or reopening. During a transition keep the current label until the next phase starts.

## Initial questions

Apply [session entry](../references/phases/00-bootstrap.md#session-entry). Use the applicable format without a phase label, including in visible tool prompts. Omit settled questions.

**Memory destination**

```text
Where would you like to save the business memory?
<Offer the verified candidate directories or ask for a directory path.>
<State the next applicable entry action after the choice.>
```

**Functional role**

```text
Which role best describes your participation in this initiative? Selecting a role saves it immediately in the local .local-memory.toml for future sessions. Add “this session only” to use it once.

<List the canonical human roles grouped by category.>
Skip for this session
Continue without a profile and remember this preference

<Explain that authorized setup creates the local cache even if the participant skips the profile. State the next preparation action.>
```

## Prototype behavior

```text
[Phase NN - <active phase>] <review goal and recommendation>
1. Static — visual layout only, lowest effort.
2. Scripted — navigation between prepared states, moderate effort.
3. Functional — approved local logic, higher effort.
Which behavior should we generate?
Next — <variant and review scope>
```

## Preparation entry

```text
[Phase 00 — Preparation] <Name the specific setup or preparation work needed.>
<State the next action. If a decision is needed immediately, use the decision format with this phase label.>
```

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
<Continue the next authorized action. If input is needed, use the applicable request format.>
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
