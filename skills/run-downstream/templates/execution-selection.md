# Path comparison

Use the participant's language. Keep one row per path and use concrete risks for the current slice. Show the question only when a choice is pending in interactive execution. Otherwise state the decision and its source, the analysis result or the blocker.

```text
[Phase 01 - Analysis] Refinement & execution path — <slice and projects>
<Complexity and regression risk with concrete evidence. Relevant architecture and test findings.>

| Path | Assessment | Benefit | Risk or blocker | Relative time / tokens |
|---|---|---|---|---|
| 1. Refined — pre-dev `scope-refinement` (`003`/`004` + UX, skips `001`/`002`) then TDD | <status> | <benefit> | <risk> | <cost> |
| 2. Direct — fast-path TDD (skips `scope-refinement`) | <status> | <benefit> | <risk> | <cost> |

**Recommendation — <Refined | Direct>:** <Justify using concrete scope evidence: for **high complexity** (multi-project, domain invariants, concurrency, contract changes, frontend with prototype or multi-session handoff), explain the specific defect/regression risk `Direct` leaves; for **low complexity** (isolated bugfix, simple CRUD, thin BFF or already-complete spec), explain why generating `003`/`004` adds time and tokens with little extra assurance.>
Which eligible path would you like to use?
Next — <next required input or execution step>
```

Decision line for the existing record or session:

```text
<slice, change/PBIs if linked, source revision or scope reference, projects> | recommended <path and rationale> | selected <path> | authority <operator choice reference> | disclosed risks <by path> | constraints <required controls, Review & QA policy, and evidence references>
```
