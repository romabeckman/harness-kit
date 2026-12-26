# Path comparison

Use the participant's language. Always render the comparison table with one row per path and concrete trade-offs for the current slice. **PROHIBITED:** mention internal skill names or meta-rules (e.g., *"the run-downstream skill requires..."*). Show the question only when a choice is pending in interactive execution. Otherwise state the decision and its source, the design result or the blocker.

```text
[Phase 02 - Design] Refinement & execution path — <slice and projects>
<Internal architecture (`docs/adr/ARCHITECTURE.md`) and test baseline (`docs/adr/TESTS.md`) status, complexity, and explicitly deferred scope boundaries.>

| Path | Assessment | Benefit | Risk or blocker | Relative time / tokens |
|---|---|---|---|---|
| A. Refined — pre-dev `scope-refinement` (`003`/`004` + UX, skips `001`/`002`) using agreed `02 Design` architecture, then `03 Execution` TDD | <status> | <benefit> | <risk> | <cost> |
| B. Direct — skip `scope-refinement` and go straight to `03 Execution` TDD using agreed `02 Design` architecture & `TESTS.md` | <status> | <benefit> | <risk> | <cost> |

**Recommendation — <A. Refined | B. Direct>:** <Justify using concrete scope evidence: for **high complexity** (multi-project, domain invariants, concurrency, contract changes, frontend with prototype or multi-session handoff), explain the specific defect/regression risk `Direct` leaves; for **low complexity** (isolated bugfix, simple CRUD with settled PBB rules and `02 Design` baseline, or thin BFF), explain why generating `003`/`004` adds time and tokens with little extra assurance.>

A. Refined — <short summary>
B. Direct — <short summary>

Which option would you like to use?
Next — <`02.5` `scope-refinement` (`003`/`004`/UX) if `Refined`, or close `02 Design` and confirm starting `03 Execution` if `Direct`>
```

Decision line for the existing record or session:

```text
<slice, change/PBIs if linked, source revision or scope reference, projects> | recommended <path and rationale> | selected <path> | authority <operator choice reference> | disclosed risks <by path> | constraints <required controls, Review & QA policy, and evidence references>
```
