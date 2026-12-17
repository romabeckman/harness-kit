# Functionality detail documents

Use `details/FNxx.md` when behavioral detail or acceptance scenarios for a functionality would make `PBB.md` hard to read. Group only related detail, identify the parent `FNxx` and its `PBIxx` items, link each PBI from `PBB.md`, and start with `[Back to PBB](../PBB.md)`. Include only sections relevant to known, proposed, or explicitly unknown behavior. Use package-unique `ACxx` IDs.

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

## Rules

- **Scenario coverage:** Cover the main scenario and every material known exception per PBI. Probe alternate paths, invalid inputs, boundary values, unauthorized actions, invalid states, external failures, and repeated actions. **PROHIBITED:** invent responses for unanswered cases — record unknowns as open questions with impact.
- **Observable checks:** Write acceptance checks (`ACxx`) with concrete input/trigger, resulting state or artifact, and what remains unchanged.
- **Reuse & scope:** Reference shared `BRxx` rules and `FLxx`/`STxx` steps instead of repeating them. Include preconditions, postconditions, permissions, dependencies, state changes, side effects, and quality constraints only when they clarify this functionality (never force all template sections per PBI). Separate functional behavior from implementation choices; flag proposed scenarios and link unresolved behavior to `Qxx`.
- **Interfaces & handoffs:** Preserve supplied commands, screens, options, defaults, validation messages, and fallbacks. For handoffs, capture artifact, producer, consumer, required contents, approval conditions, and lineage. Include illustrations only when supported or explicitly labeled as examples.
