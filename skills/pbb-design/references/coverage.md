# Source coverage document

Use `coverage.md` when evidence and semantic checks need an independent verification map derived from original statements, discovered behavior, and live records. Start with `[Back to PBB](PBB.md)`.

## Template

```md
# Source coverage

[Back to PBB](PBB.md)

## Evidence map
| Evidence | Source and recoverable wording | Disposition | Owner and affected IDs | Check or exclusion reason |
| --- | --- | --- | --- | --- |
| EV01 | [S or Q ID and passage] | [Confirmed, proposed, unknown, excluded or superseded] | [IDs] | [Check or reason] |

## Semantic checks
| Dimension | Verification | Result and affected IDs | Follow-up or evidence |
| --- | --- | --- | --- |
| Evidence | Were all supplied obligations preserved with their qualifications? | [Result and IDs] | [Check or reason] |
| Functionalities | Are discovered capabilities represented and linked to their personas, problems and expectations? | [Result and IDs] | [Gap or evidence] |
| Behavior | Were material conditions, results, alternatives and exceptions considered? | [Result and IDs] | [Gap or evidence] |
| Rules | Does each material rule have a corresponding behavior and acceptance check? | [Result and IDs] | [Gap or evidence] |
| Acceptance | Do known obligations have observable verification? | [Result and IDs] | [Gap or evidence] |
| Dependencies | Are known prerequisites and affected outcomes documented? | [Result and IDs] | [Gap or evidence] |
| Quality | Are relevant quality constraints preserved at their applicable scope? | [Result and IDs] | [Gap or evidence] |
| Decisions | Do material uncertainties have impacts and affected records recorded? | [Result and IDs] | [Gap or evidence] |
| Technical context | Were supplied technical artifacts preserved faithfully and linked to their scope? | [Result and IDs] | [Gap or evidence] |
```

## Rules

- **Inventory & split:** Inventory material statements before summarizing. Split compound statements into independently verifiable `EVxx` rows, preserving qualifiers, values, units, defaults, alternatives, exclusions, and corrections. Retain enough wording to recover inaccessible sources; redact secrets and unrelated personal data.
- **Bidirectional evidence check:** Reconcile `Evidence map` <-> original source inventory in both directions. Every active obligation requires an owner + check or an explicit unresolved question (`Qxx`). Flag proposed behavior and retain superseded statements that could be mistaken for active scope. An exclusion requires a boundary or reason (never a dummy PBI).
- **Semantic vs. evidence separation:** Evaluate `Semantic checks` independently against discovered product behavior — preserving every supplied obligation never proves relevant behavior was fully discovered.
- **Gaps:** Record gaps with affected records, impact, and next action. Report unavailable source material or unavailable validation explicitly.
