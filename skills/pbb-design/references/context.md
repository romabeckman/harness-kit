# Context document

Use `context.md` when boundaries, terminology or actor responsibilities need
more explanation than the core Product and Personas records can hold. Keep
the core records in `PBB.md` and link them to this document where useful.
Start with a relative link back to `PBB.md`.

## Template

Use the following sections for applicable information. Write in the scope
language and cite `Sxx`, `Qxx` or `Axx` from the entry document.

```md
# Product context

[Back to PBB](PBB.md)

## Scope and boundaries
| Included | Excluded or deferred | Basis |
| --- | --- | --- |
| [Scope] | [Boundary] | [IDs] |

## Vocabulary
| Term | Meaning in this product | Basis |
| --- | --- | --- |
| [Term] | [Meaning] | [IDs] |

## Actors and success
| Persona | Responsibility | Current difficulty | Observable success | Basis |
| --- | --- | --- | --- | --- |
| [PE ID] | [Role] | [Difficulty] | [Outcome] | [IDs] |
```

Link existing persona and expectation IDs where applicable. Distinguish
responsibility from permission to approve or act. Mark inferred details as
provisional and preserve unknown boundaries. Avoid duplicating the full
backlog or adding unsupported success metrics.

When technical information or integrations span several flows, add a shared
technical block using the [flow reference](flows.md#technical-context-for-the-flow).
Preserve supplied contracts, models and diagrams there and link the affected
flows. Use the same approach for material with no established journey.
