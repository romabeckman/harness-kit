# Functionality detail documents

Use `details/FNxx.md` when the functional behavior or acceptance scenarios for
one functionality would make the main backlog difficult to read. Group only
related detail, identify the parent functionality and its PBIs, and link each
PBI to its detail from the entry document. Start with a link to `../PBB.md`.
Include sections only when relevant to known, proposed or explicitly unknown
behavior. Use stable `ACxx` IDs unique within the package.

## Template

```md
# FN01 - [Functionality name]

[Back to PBB](../PBB.md)

Parent functionality: [FN ID]
PBIs: [PBI IDs]

## Functional behavior
[Expected behavior and observable result, linked to its basis.]

## Inputs and outputs
| PBI | Input or trigger | Output or result | Basis |
| --- | --- | --- | --- |
| [PBI ID] | [Information or event] | [Information, artifact or outcome] | [IDs] |

## Preconditions and postconditions
| PBI | Preconditions | Postconditions | Basis |
| --- | --- | --- | --- |
| [PBI ID] | [Required prior state or condition] | [Resulting state or condition] | [IDs] |

## Business rules
| Rule | Applies to | Behavior or scenario | Basis |
| --- | --- | --- | --- |
| [BR ID or local rule] | [PBI IDs] | [Effect of rule] | [IDs] |

## Acceptance scenarios
| Check | PBI | Given | When | Then | Rule or step | Basis |
| --- | --- | --- | --- | --- | --- | --- |
| AC01 | [PBI ID] | [Actor and state] | [Action or event] | [Observable result] | [ID or none] | [IDs] |

## Exceptions and recovery
| PBI | Condition or failure | Observable result | Recovery or next state | Basis |
| --- | --- | --- | --- | --- |
| [PBI ID] | [Known exception or unknown] | [Result] | [Supported recovery or unknown] | [IDs] |

## Permissions
| PBI | Actor | Allowed or denied action | Result when not allowed | Basis |
| --- | --- | --- | --- | --- |
| [PBI ID] | [Actor or role] | [Known authority] | [Known result or unknown] | [IDs] |

## State changes and side effects
| PBI | State or artifact changed | Preserved or unaffected result | Basis |
| --- | --- | --- | --- |
| [PBI ID] | [Known changes] | [Known unchanged results] | [IDs] |

## Dependencies
| PBI | Prerequisite outcome | Reason | Basis |
| --- | --- | --- | --- |
| [PBI ID] | [PBI or FL ID and outcome] | [Why required] | [IDs] |

## Quality requirements
| PBI | Attribute | Known constraint | Basis |
| --- | --- | --- | --- |
| [PBI ID] | [Quality attribute] | [Constraint or unknown] | [IDs] |

## Interfaces and artifacts
| PBI | Screen, command, message or artifact | Supplied behavior or contents | Basis |
| --- | --- | --- | --- |
| [PBI ID] | [Interface or artifact] | [Known options, defaults, validation or contents] | [IDs] |

## Open questions
| Question | Behavior not determined | Affected PBIs | Impact |
| --- | --- | --- | --- |
| [Q ID] | [Unknown behavior] | [IDs] | [Specific impact] |
```

Describe the main scenario and each material known exception for every PBI.
Investigate applicable alternate paths, invalid inputs, boundary values,
unauthorized actions, invalid states, external failures and repeated actions.
Record only behaviors supported by evidence; do not invent the response to
unanswered cases. Make acceptance checks observable and include relevant input,
resulting artifact or state, and what is known to remain unchanged. A relevant
unknown may be recorded as an open question with its impact.

Reference shared rules and steps without repeating them. Include preconditions,
postconditions, permissions, dependencies, state changes, side effects and
quality constraints only when they clarify this functionality. Distinguish
functional behavior from implementation choices. Mark proposed scenarios and
link unresolved behavior to its question. Do not require every template section
for every PBI.

For interfaces preserve supplied commands, screens, options, defaults,
validation messages and fallback behavior. For handoffs identify the artifact,
producer, consumer, required contents, approval conditions and lineage.
Include illustrations only when supported or explicitly marked as examples.
