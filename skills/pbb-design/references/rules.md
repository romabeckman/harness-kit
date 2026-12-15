# Business rules document

Use `rules.md` for rules shared by steps or PBIs, or whose combinations,
exceptions or precedence need independent representation. Discover and record
rules only as supported; do not fill empty categories with invented policy.
Keep each rule in one authoritative place and link affected flows or details to
it. Start with a relative link back to `PBB.md`. Use stable `BRxx` IDs unique
within the package.

## Template

```md
# Shared business rules

[Back to PBB](PBB.md)

## Rules
| Rule | Category | Applies when | Required behavior | Exception or precedence | Affected steps and PBIs | Acceptance checks | Basis |
| --- | --- | --- | --- | --- | --- | --- | --- |
| BR01 | [Category] | [Condition] | [Behavior] | [Exception, established precedence or unknown] | [IDs] | [AC or PBI IDs] | [IDs] |
```

Investigate applicable categories: eligibility, authorization, validation,
calculation, temporal behavior, restrictions and data or process integrity.
Preserve exact boundaries, thresholds, formulas, units, rounding, defaults and
logical operators, including AND versus OR. Distinguish a rule's condition
from its required result. Identify invariants and exceptions that materially
change an outcome. State precedence only when established; if sources conflict
or precedence is unknown, cite both and link an unresolved `Qxx` in `PBB.md`.

For complex combinations, use a decision table rather than an ambiguous prose
summary. Make condition columns explicit and show the outcome for each known
combination; mark unsupported combinations unresolved instead of guessing.

```md
### BR01 — [Rule name]
| Condition A | Condition B | Outcome | Basis |
| --- | --- | --- | --- |
| [Value] | [Value] | [Known result] | [IDs] |
```

For every rule, link the affected behaviors and corresponding acceptance
checks. Each material rule needs at least one behavior or PBI that demonstrates
its result; each acceptance check that applies a shared rule should cite its
`BRxx` ID. Keep local rules near their PBI or journey. Put technical constraints
in the technical block of [flows](flows.md#technical-context-for-the-flow) or
the shared technical context in [context](context.md), unless they also define
an explicit business rule.
