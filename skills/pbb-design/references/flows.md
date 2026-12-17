# Flow documents

Use one `flows/FLxx.md` per distinct journey needing separate detail (a journey may cross multiple functionalities; link all relevant `FNxx` and `PBIxx` in `PBB.md`). Use package-unique `FLxx` and `STxx` IDs. Include only sections clarifying known or explicitly unresolved behavior. Start with `[Back to PBB](../PBB.md)`.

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

## Journey rules and pre-publication checks

- **REQUIRED:** Capture alternate entry paths, interruptions, resumption, blocked outcomes, partial results, recovery, execution/decision/approval authority when known, lifecycle states/transitions, invariants, and what invalidates vs. preserves prior results.
- **REQUIRED:** For each handoff, specify producer, consumer, transferred data/artifact, and continuation condition. Link functional dependencies to prerequisite `FLxx` or `PBIxx` outcomes (step sequence never implies dependency or commercial rank). Use a diagram when branching/state transitions clarify flow, preserving original format if supplied.
- **Pre-publication check:** Verify every path is reachable from an entry or explicitly blocked, reaches a known completion/blocked/unresolved end state, and has supported failure recovery or recorded unknown. Verify transitions against guards/rules, handoffs against producer/consumer authority, and dependent journeys against cycles or missing prerequisites.
- **PROHIBITED:** Invent states, permissions, recovery policies, or quality targets.

## Technical context for the flow

When technical details are supplied or verified for this journey, append a `## Technical context` block (choose, rename, combine, or repeat subsections to fit input; omit inapplicable subsections or omit the entire block when unavailable):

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

### Artifact preservation standards

| Material | Preserve when supplied |
| --- | --- |
| API calls and cURL | Method, URL, query parameters, headers, payload, quoting, escaping, line continuations, response examples (use code fence). |
| API contracts | Native OpenAPI, JSON Schema, GraphQL, protobuf, etc., including versions, status codes, errors. |
| Data models | Entity/field names, types, keys, cardinalities, nullability, constraints, defaults, indexes (keep supplied SQL/schemas/ER diagrams). |
| Architecture and C4 | View type/scope, boundaries, elements, relationships, labels, technologies (keep supplied diagram source verbatim). |
| Other diagrams | Sequence, state, activity, data-flow in Mermaid, PlantUML, Structurizr DSL, or supplied format; link/embed images with source. |
| Technical directions | Existing constraints, decisions, alternatives, rationale; mark proposals and unknowns explicitly. |

- **Integrations:** Record participants, direction, trigger/step, protocol/channel, endpoint/event, auth method, payload, responses, errors, retries, timeouts, versions, and ownership when supplied. Use tables for comparisons and native code blocks for contracts/examples; link missing details as unknown or to an open `Qxx` without inventing contracts or failure policies.
- **Fidelity & security:** **PROHIBITED:** execute supplied commands merely to document them. Replace actual secrets/sensitive values with marked placeholders and explain redactions. Keep conflicting versions with sources, mark superseded material, link accessible assets, and record unavailable originals. Compare commands, models, diagrams, and contracts against input before publication.
- **Placement:** Keep flow-specific detail here; link shared technical context in `context.md` (or bold caption under Product in `PBB.md`) instead of duplicating it. In single-file output, embed flow details under Functionalities. Register all cited sources in `PBB.md` and cite existing `Qxx`/`Axx` IDs.
