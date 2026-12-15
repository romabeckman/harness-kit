# Source coverage document

Use `coverage.md` when evidence and semantic checks need an independent
verification map. Derive it from the original statements, discovered behavior
and live records. Keep evidence coverage separate from behavioral completeness:
preserving every supplied obligation does not prove that relevant behavior has
been discovered. Start with a relative link back to `PBB.md`.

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

Inventory material statements before summarizing. Preserve qualifiers, values,
units, defaults, alternatives, exclusions and corrections. Split compound
statements into independently verifiable rows. Include enough wording to recover
inaccessible sources, and redact secrets and unrelated personal data.

Check the evidence map against the original source inventory in both directions.
Every active obligation needs an owner and check or an explicit unresolved
question. Separately review the semantic checks against the discovered product
behavior; do not infer completeness from source-map coverage. Identify proposed
behavior and retain superseded statements that could be mistaken for current
scope. An exclusion needs a boundary or reason, and does not require a new PBI.
Record gaps with their affected records, impact and next action. Report
unavailable source material or validation explicitly.
