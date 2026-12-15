# Decision history document

Use `decisions.md` when questions and assumptions in `PBB.md` need supporting
excerpts, option history or change impact. Classify each material decision as
scope, behavior, rule, priority or constraint. Identify its authority when
known, the information needed to resolve it, whether it blocks central behavior
or is complementary, and how its effects propagate. The core `Qxx` and `Axx`
records in `PBB.md` remain authoritative. Start with a link back to `PBB.md`.

## Template

```md
# Decision history

[Back to PBB](PBB.md)

## Supporting evidence
| Decision | Classification | Authority | Source and original wording | Options and rationale | Resolution needed | Disposition and impact | Affected IDs |
| --- | --- | --- | --- | --- | --- | --- | --- |
| [Q or A ID] | [Scope, behavior, rule, priority or constraint] | [Person or unknown] | [S ID and excerpt] | [Options] | [Information or decision needed] | [Recorded status; blocker or complementary] | [IDs] |

## Changes
| Current decision | Superseded decision | Changed behavior, rule or rank | Propagated records | Revalidation required | Unaffected scope |
| --- | --- | --- | --- | --- | --- |
| [Q ID] | [Q ID] | [Impact] | [FL, BR, PBI, AC or other IDs] | [Records and checks to revisit] | [Scope] |
```

Preserve the original suggestion, human wording, answer author, status and
deferrals. For a short answer such as `D`, retain the option text shown and
the exact answer separately. Mark proposals and unknowns explicitly. State
whether a decision blocks a PBI because it controls central behavior, or is
complementary and can be resolved later. Identify the flows, rules, PBIs,
scenarios and quality constraints affected by resolution or revision, then
revalidate those records and their dependencies. Record supersession in the
core question using `Supersedes` and update affected PBI references. Never use
this file to override the entry document's decision state.
