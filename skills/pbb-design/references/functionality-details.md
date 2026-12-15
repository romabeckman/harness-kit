# Functionality detail documents

Use `details/FNxx.md` to group the acceptance detail for one functionality.
Start with a link to `../PBB.md` and identify the parent functionality and
its PBIs. Link each PBI to its relevant detail from the entry document.

## Template

```md
# FN01 - [Functionality name]

[Back to PBB](../PBB.md)

## Acceptance scenarios
| Check | PBI | Given | When | Then | Rule or step | Basis |
| --- | --- | --- | --- | --- | --- | --- |
| AC01 | [PBI ID] | [Actor and state] | [Action or event] | [Observable result] | [ID or none] | [IDs] |
```

For every PBI describe the main scenario and each material exception supported
by evidence. Include the input, expected artifact or state, and what remains
unchanged. Reference shared rules and steps without repeating them. Mark
proposed scenarios and link unresolved behavior to its question.

For interfaces preserve supplied commands, screens, options, defaults,
validation messages and fallback behavior. For handoffs identify the artifact,
producer, consumer, required contents, approval conditions and lineage.
Include illustrations only when supported or explicitly marked as examples.
