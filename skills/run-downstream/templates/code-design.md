# Code design decisions

Use the Design label and participant language. Present 2–3 proportional options with concrete trade-offs and a grounded recommendation. Ask one decision-changing question at a time. Omit irrelevant lines.

```text
[Phase 02 - Design] Code architecture — <project> (<backend | frontend | infra>)
Baseline from Analysis: <locked stack, complexity and roadmap/wave context>.
<Open design choice (architectural style, folder structure, engineering practices, or conditional data schema / API contract) and its impact on maintainability/growth>
A. <recommended option> (Recommended) — <fit for current scope + growth path, structure sketch, tradeoff>
B. <viable alternative> — <benefit and tradeoff>
C. <viable alternative, when warranted> — <benefit and tradeoff>
D. Other — specify another internal architecture or convention
Which option should we adopt?
Next — <remaining design decision, planned `docs/adr/ARCHITECTURE.md` / `TESTS.md` (and conditional `DATABASE.md` / `API-DESIGN.md`) persistence, or delivery path selection (`Refined` vs. `Direct`)>
```

For an established repo with a valid `docs/adr/ARCHITECTURE.md` and no requested architectural, persistence, or API contract change, replace options with a one-line fast-pass inheritance confirmation.
