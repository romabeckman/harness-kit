# Decision history document

Use `decisions.md` when `Qxx` questions and `Axx` assumptions in `PBB.md` need supporting excerpts, option history, or change propagation beyond core fields. Start with `[Back to PBB](PBB.md)`.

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

## Rules

- **REQUIRED:** Keep core `Qxx` and `Axx` records in `PBB.md` authoritative; never override entry decision state from this file.
- **REQUIRED:** Classify each decision (`scope`, `behavior`, `rule`, `priority`, or `constraint`), identify authority if known, specify needed resolution info, and distinguish whether it **blocks central behavior** or is **complementary** (resolvable later).
- **REQUIRED:** Preserve original suggestion, exact human wording, author, status, and deferrals. For short answers (e.g., `D`), record both the option text shown and the exact short answer separately; mark proposals and unknowns explicitly.
- **REQUIRED:** When a decision resolves or changes, trace affected flows, rules, PBIs, scenarios, and quality constraints, revalidate them + dependencies, record `Supersedes` in the core `Qxx`, and update affected PBI `Decision refs`.
