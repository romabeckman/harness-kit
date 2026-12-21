# Route comparison

Use the participant's language. Keep one row per route and use concrete risks for the current slice. Show the question only when a choice is pending in interactive execution. Otherwise state the decision and its source, the analysis result or the blocker.

```text
[Phase 01 - Analysis] Execution strategy — <slice and projects>
<Complexity and regression risk with concrete evidence. Relevant architecture and test findings.>

| Route | Assessment | Benefit | Risk or blocker | Relative time / tokens |
|---|---|---|---|---|
| 1. Direct — TDD | <status> | <benefit> | <risk> | <cost> |
| 2. Refined — refinement then TDD | <status> | <benefit> | <risk> | <cost> |
| 3. Complete — Autonomous Orchestrator | <status> | <benefit> | <risk> | <cost> |

<Recommendation and why the alternatives fit less well, or recovery action>
Which eligible route would you like to use?
Next — <next required input or execution step>
```

Decision line for the existing record or session:

```text
<slice, change/PBIs if linked, source revision or scope reference, projects> | recommended <route and rationale> | selected <route> | authority <operator choice or delegation reference> | disclosed risks <by route> | constraints <mode, required controls and evidence references>
```
