# Business rules document

Use `rules.md` for rules shared across steps or PBIs, or whose combinations, exceptions, or precedence require independent representation. Keep each rule in one authoritative owner, link affected flows/details to it, start with `[Back to PBB](PBB.md)`, and assign package-unique `BRxx` IDs. **PROHIBITED:** populate empty categories with invented policy.

## Template

```md
# Shared business rules

[Back to PBB](PBB.md)

## Rules
| Rule | Category | Applies when | Required behavior | Exception or precedence | Affected steps and PBIs | Acceptance checks | Basis |
| --- | --- | --- | --- | --- | --- | --- | --- |
| BR01 | [Category] | [Condition] | [Behavior] | [Exception, established precedence or unknown] | [IDs] | [AC or PBI IDs] | [IDs] |
```

For complex combinations, use an explicit decision table instead of ambiguous prose; list all condition columns and outcomes, marking unsupported combinations unresolved rather than guessing:

```md
### BR01 — [Rule name]
| Condition A | Condition B | Outcome | Basis |
| --- | --- | --- | --- |
| [Value] | [Value] | [Known result] | [IDs] |
```

## Rules

- **Categories & precision:** Investigate applicable categories — `eligibility`, `authorization`, `validation`, `calculation`, `temporal behavior`, `restrictions`, and `data or process integrity` — only as supported by evidence. Preserve exact boundaries, thresholds, formulas, units, rounding, defaults, and logical operators (`AND` vs. `OR`).
- **Structure & conflicts:** Distinguish trigger condition from required outcome, and capture material invariants and exceptions. State precedence only when established; if sources conflict or precedence is unknown, cite both and link an unresolved `Qxx` in `PBB.md`.
- **Traceability & placement:** Link every material rule to at least one behavior/PBI demonstrating its result, and cite `BRxx` in every `ACxx` applying a shared rule. Keep local rules near their PBI or journey. Place technical constraints in [flows](flows.md#technical-context-for-the-flow) or shared technical context in [context](context.md) unless they also define an explicit business rule.
