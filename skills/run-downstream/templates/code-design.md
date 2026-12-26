# Code design decisions

Use the Design label and participant language. Present 2–3 proportional options with concrete trade-offs and a grounded recommendation. Ask one decision-changing question at a time. Omit irrelevant lines.

```text
[Phase 02 - Design] Code architecture — <project> (<backend | frontend | infra>)
Baseline from Analysis: <locked stack, complexity and roadmap/wave context>.
<Open design choice (architectural style, folder structure or engineering practices) and its impact on maintainability/growth>
1. <recommended option> (Recommended) — <fit for current scope + growth path, structure sketch, tradeoff>
2. <viable alternative> — <benefit and tradeoff>
3. <viable alternative, when warranted> — <benefit and tradeoff>
Which internal architecture / convention should we adopt? You can also specify another approach.
Next — <remaining design decision, planned `docs/adr/ARCHITECTURE.md` / `TESTS.md` persistence, or delivery path selection (`Refined` vs. `Direct`)>
```

For an established repo with a valid `docs/adr/ARCHITECTURE.md` and no requested architectural change, replace options with a one-line fast-pass inheritance confirmation.
