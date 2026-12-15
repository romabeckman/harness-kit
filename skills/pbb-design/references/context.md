# Context document

Use `context.md` when business context, boundaries, vocabulary, responsibilities
or constraints apply across multiple functionalities and need more explanation
than the core records can hold. Keep problems, expectations and personas
authoritative in `PBB.md`; link their IDs rather than repeating their records.
Use only the applicable sections. Start with a relative link back to `PBB.md`.

## Template

Use the following sections for applicable information. Write in the scope
language and cite `Sxx`, `Qxx` or `Axx` from the entry document.

```md
# Product context

[Back to PBB](PBB.md)

## Business context
| Motivation | Current situation (AS-IS context) | Desired direction (TO-BE) | Objective or expectation references | Basis |
| --- | --- | --- | --- | --- |
| [Why this initiative exists] | [Current context] | [Desired direction] | [PBB intent or EX IDs] | [IDs] |

## Scope and boundaries
| Included | Excluded | Deferred | Unknown | Basis |
| --- | --- | --- | --- | --- |
| [Scope] | [Boundary] | [Later scope] | [Unresolved boundary] | [IDs] |

## Vocabulary
| Term | Meaning in this product | Basis |
| --- | --- | --- |
| [Term] | [Meaning] | [IDs] |

## Responsibilities and authority
| Participant or persona | Responsibility | May execute | May decide | May approve | Basis |
| --- | --- | --- | --- | --- | --- |
| [Name or PE ID] | [Accountability] | [Known authority or unknown] | [Known authority or unknown] | [Known authority or unknown] | [IDs] |

## Success signals
| Expectation | Observable signal or metric supplied | Basis |
| --- | --- | --- |
| [EX ID] | [Signal, supplied measure, or unknown] | [IDs] |

## Shared constraints
| Constraint | Scope | Source or status | Affected records |
| --- | --- | --- | --- |
| [Organizational, legal, contractual or other known limit] | [Functions or journeys] | [IDs; confirmed, proposed or unknown] | [IDs] |

## Cross-cutting quality requirements
| Attribute | Requirement or constraint | Scope | Basis |
| --- | --- | --- | --- |
| [Quality attribute] | [Known restriction or unknown] | [Functions or journeys] | [IDs] |

## Risks and dependencies
| Risk or dependency | Known consequence | Affected records | Status and basis |
| --- | --- | --- | --- |
| [Risk or prerequisite] | [Impact or unknown] | [IDs] | [IDs; confirmed, proposed or unknown] |

## Shared technical context
[Shared constraints or supplied technical artifacts that span journeys or have no established journey.]
```

## Shared technical context guidance

Use the technical-context structure in [flows](flows.md#technical-context-for-the-flow)
for supplied or verified technical constraints that span multiple journeys or
have no established journey. Preserve source, status, scope and original
artifacts, and link the affected flows and PBIs. Do not create a separate
technical overview or use this section to introduce design decisions.

Link existing persona and expectation IDs where applicable. Distinguish
responsibility from permission to approve or act; do not infer authority from a
role title. Keep persona activity, problems and expectations authoritative in
`PBB.md`. Link to `EXxx` rather than repeating expectation details. Mark
inferred details as provisional and preserve unknown boundaries. Record only
material constraints and quality requirements supported by evidence. Do not
invent targets, baselines, SLAs, architecture or implementation choices.
Avoid duplicating the full backlog or adding unsupported success metrics.
