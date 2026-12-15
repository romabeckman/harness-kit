# Flow documents

Use one `flows/FLxx.md` per distinct journey that needs separate detail. A
journey may cross several functionalities; link every relevant functionality
and PBI in `PBB.md`. Use stable `FLxx` and `STxx` IDs, unique across the package.
Include only sections that clarify known or explicitly unresolved behavior.
Start with a link to `../PBB.md`.

## Template

```md
# FL01 - [Journey name]

[Back to PBB](../PBB.md)

Functionalities: [FN IDs]
Personas: [PE IDs]
PBIs: [PBI IDs]

## Entry and completion
| Trigger | Prerequisites | Completion state | Basis |
| --- | --- | --- | --- |
| [Trigger] | [Conditions] | [Result] | [IDs] |

## Steps
| Step | Actor | Input and prerequisites | Action | Output and next state | PBI | Basis |
| --- | --- | --- | --- | --- | --- | --- |
| ST01 | [Actor] | [Conditions] | [Action] | [Result] | [ID] | [IDs] |

## Alternatives and recovery
| From step | Condition | Behavior | Next step or end state | Basis |
| --- | --- | --- | --- | --- |
| [ST ID] | [Condition] | [Behavior] | [Destination] | [IDs] |

## States and transitions
| Current state | Event or condition | Next state | Guard or rule | Affected steps and PBIs | Basis |
| --- | --- | --- | --- | --- | --- |
| [State] | [Event] | [State] | [Known condition or none] | [IDs] | [IDs] |

## Handoffs
| Producer | Consumer | Information or artifact transferred | Continuation condition | Failure or partial result | Basis |
| --- | --- | --- | --- | --- | --- |
| [Actor or step] | [Actor or system] | [Known contents] | [Condition] | [Known behavior or unknown] | [IDs] |

## Dependencies
| Prerequisite journey or PBI | Required outcome | Dependent steps or PBIs | Basis |
| --- | --- | --- | --- |
| [FLxx or PBIxx] | [Outcome that must exist] | [IDs] | [IDs] |

## Invariants
| Condition that must remain true | Applies to | Basis |
| --- | --- | --- |
| [Invariant] | [States, steps or PBIs] | [IDs] |

## Journey-specific quality constraints
| Attribute | Constraint | Affected steps or outcomes | Basis |
| --- | --- | --- | --- |
| [Quality attribute] | [Known constraint or unknown] | [IDs] | [IDs] |
```

Document supported alternate entry paths, interruptions, resumption, blocked
outcomes, partial results and recovery. Show who can start, decide and approve
when established. Identify lifecycle states and transitions when meaningful,
conditions that must remain true, and what changes invalidate earlier results
versus leave them valid. For each handoff, identify producer, consumer,
transferred information or artifact, and the condition for continuation. Link
functional dependencies to prerequisite outcomes and affected `FLxx` or
`PBIxx` IDs. A sequence in the steps is not itself a dependency or commercial
rank. Use a diagram if branching or state transitions are easier to follow
visually; preserve its source format when supplied.

Before publication, check that every documented path is reachable from an
entry or is explicitly blocked, that each path reaches a known completion,
blocked or unresolved end state, and that failures have a supported recovery
or a recorded unknown. Check state transitions against guards and rules,
handoffs against producer and consumer responsibilities, and dependent
journeys for cycles or missing prerequisites. Do not invent states,
permissions, recovery policies or quality targets.

## Technical context for the flow

When technical information is supplied or verified for this journey, add a
technical block to the flow document. Choose, rename, combine or repeat sections
to fit the material. Omit inapplicable sections. The outline below is illustrative.

```md
## Technical context

### [Technical topic]
**Source** [S, Q or A IDs and recoverable location]
**Status** [Observed, confirmed, proposed or unknown]
**Scope** [Affected steps, PBIs or systems]

[Explanation and supplied technical material in its original format.]

### Integrations
| System or service | Step and purpose | Contract or channel | Data exchanged | Failure behavior | Source |
| --- | --- | --- | --- | --- | --- |
| [Integration] | [ST or PBI ID and purpose] | [Supplied details] | [Supplied data] | [Known behavior or unknown] | [IDs] |

#### [Integration name, when more detail is available]
[Contract, examples, constraints and open questions as applicable.]
```

Preserve the technical material supplied for the flow. Use the representation
that carries its meaning without losing detail.

| Material | Preserve when supplied |
| --- | --- |
| API calls and cURL | Method, URL, query parameters, headers, payload, quoting, escaping, line continuations and response examples. Use an appropriate code fence. |
| API contracts | Native OpenAPI, JSON Schema, GraphQL, protobuf or other definitions, including versions, status codes and errors. |
| Data models | Entity and field names, types, keys, cardinalities, nullability, constraints, defaults and indexes. Retain SQL, schemas or ER diagrams as supplied. |
| Architecture and C4 | View type and scope, boundaries, elements, relationships, labels and technologies. Preserve supplied diagram source in its original notation. |
| Other diagrams | Sequence, state, activity, data-flow and other views in Mermaid, PlantUML, Structurizr DSL or the supplied format. Link or embed supplied images with their source. |
| Technical directions | Existing constraints, decisions, alternatives and rationale. Mark proposals and unknowns explicitly. |

For each integration, document the participants, direction, trigger or step,
protocol or channel, endpoint or event, authentication method, exchanged data,
responses, errors, retries and timeouts when available. Include versions and
ownership when supplied. Use tables for comparisons and native code blocks for
contracts or examples. Mark missing material details as unknown and link an
existing question when relevant. Do not invent contracts or failure policies.

Keep code, schemas and diagram source faithful to the input. Do not execute
supplied commands merely to document them. Replace actual secrets and sensitive
values with marked placeholders and explain redactions. Preserve conflicting
versions with their sources and identify superseded material. Link accessible
assets and record when originals are unavailable.

Place flow-specific detail here and link shared material rather than duplicating
it. For technical information spanning several flows, use `context.md` when a
separate context document is warranted, or a bold caption under Product in
`PBB.md`. If no distinct journey is established, use the same locations.
In single-file output, embed flow details under Functionalities. Register cited
sources in `PBB.md` and link decisions by their existing IDs. Before publication,
compare commands, models, diagrams and integration contracts with the input.
