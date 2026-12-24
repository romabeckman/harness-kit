# Path comparison

Use the participant's language. Keep one row per path and use concrete risks for the current slice. Show the question only when a choice is pending in interactive execution. Otherwise state the decision and its source, the analysis result or the blocker.

```text
[Phase 01 - Analysis] Refinement & execution path — <slice and projects>
<Complexity and regression risk with concrete evidence. Relevant architecture and test findings.>

| Path | Assessment | Benefit | Risk or blocker | Relative time / tokens |
|---|---|---|---|---|
| 1. Refined — interactive scope-refinement then TDD | <status> | <benefit> | <risk> | <cost> |
| 2. Direct — fast-path TDD | <status> | <benefit> | <risk> | <cost> |

<Recommendation and why the alternative fits less well, or recovery action>
Which eligible path would you like to use?
Next — <next required input or execution step>
```

Decision line for the existing record or session:

```text
<slice, change/PBIs if linked, source revision or scope reference, projects> | recommended <path and rationale> | selected <path> | authority <operator choice reference> | disclosed risks <by path> | constraints <required controls, Review & QA policy, and evidence references>
```
