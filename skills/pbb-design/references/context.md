# Context document

Use `context.md` when business context, boundaries, vocabulary, responsibilities, or constraints apply across multiple functionalities and need more explanation than core `PBB.md` records can hold. Start with `[Back to PBB](PBB.md)`.

## Template

Include only applicable sections. Write in the scope language and cite `Sxx`, `Qxx`, or `Axx` from `PBB.md`:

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

- **REQUIRED:** Follow the technical-context structure in [flows](flows.md#technical-context-for-the-flow) for supplied or verified technical constraints spanning multiple journeys or having no established journey. Preserve source, status, scope, and original artifacts, and link affected flows and PBIs.
- **REQUIRED:** Keep problems, expectations (`EXxx`), and personas (`PExx`) authoritative in `PBB.md`; link their IDs instead of repeating records. Distinguish responsibility from permission to execute, decide, or approve; mark inferred details provisional and preserve unknown boundaries.
- **PROHIBITED:** Infer authority from a role title; create a separate technical overview or introduce architecture, design choices, targets, baselines, SLAs, or unsupported metrics; duplicate the full backlog. Record only constraints and quality requirements backed by evidence.
