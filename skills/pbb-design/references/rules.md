# Business rules document

Use `rules.md` for conditions shared by multiple steps or PBIs. Keep each
rule in one authoritative place and link affected flows or details to it.
Start with a relative link back to `PBB.md`. Use stable `BRxx` IDs.

## Template

```md
# Shared business rules

[Back to PBB](PBB.md)

## Rules
| Rule | Applies when | Required behavior | Exception or conflict | Affected steps and PBIs | Basis |
| --- | --- | --- | --- | --- | --- |
| BR01 | [Condition] | [Behavior] | [Exception or none] | [IDs] | [IDs] |
```

Preserve exact thresholds, units, defaults and combinations of conditions,
including AND versus OR. Record precedence only when established. When sources
conflict, cite both and link the unresolved question in `PBB.md`. Give each
material exception its own observable outcome. Keep technical constraints in
the technical overview unless they also define an explicit business rule.
