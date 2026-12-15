# Decision history document

Use `decisions.md` when questions and assumptions in `PBB.md` need supporting
excerpts, option history or change impact. The core `Qxx` and `Axx` records
remain authoritative. Start with a link back to `PBB.md`.

## Template

```md
# Decision history

[Back to PBB](PBB.md)

## Supporting evidence
| Decision | Source and original wording | Options and rationale | Disposition | Affected IDs |
| --- | --- | --- | --- | --- |
| [Q or A ID] | [S ID and excerpt] | [Options] | [Recorded status] | [IDs] |

## Changes
| Current decision | Superseded decision | Changed behavior or rank | Unaffected scope |
| --- | --- | --- | --- |
| [Q ID] | [Q ID] | [Impact] | [Scope] |
```

Preserve the original suggestion, human wording, answer author, status and
deferrals. For a short answer such as `D`, retain the option text shown and
the exact answer separately. Mark proposals and unknowns explicitly. Record
supersession in the core question using `Supersedes` and update affected PBI
references. Never use this file to override the entry document's decision state.
