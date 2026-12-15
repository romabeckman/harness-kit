# Flow documents

Use one `flows/FLxx.md` per distinct journey that needs separate detail.
Keep the journey linked to its functionality and PBIs in `PBB.md`. Use stable
`FLxx` and `STxx` IDs within the package. Start with a link to `../PBB.md`.

## Template

```md
# FL01 - [Journey name]

[Back to PBB](../PBB.md)

Functionality: [FN ID]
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
```

Document supported alternate entry paths, interruptions, resumption and
blocked outcomes. Show who can start, decide and approve when established.
State which changes invalidate earlier results and which leave them valid.
Use a diagram if branching is easier to follow visually. Journey order does
not establish commercial rank or prerequisites by itself.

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
