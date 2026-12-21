# Local cache contract

Use Python 3.11+ and run `python <local-memory>/scripts/local_memory.py <operation> <root>`. Supply existing canonical roots. The caller verifies setup authority and project identity before cache writes. The consuming workflow verifies handoff revisions before development.

| Operation | Arguments | Effect |
|---|---|---|
| `resolve` | Entry root | Read a local pointer or the Business Memory project mappings. A pointer can be returned before the caller authorizes access to its destination. |
| `check` | Entry root | From a project, verify Business Memory orientation and the reverse mapping. From Business Memory, inspect the local map. Validate each selected checkout separately before use. |
| `setup` | Verified root | Initialize the ignored cache, preserving saved preferences. |
| `link` | Project root, `--business-root <root> --project-id project:<id>` | Save both directions. Use `--replace` after confirming a moved checkout or a moved Business Memory whose old location is absent. Resolve other project-side conflicts before linking. |

The CLI emits one JSON object. Do NOT output conversational text. `COMPLETED` is exit 0 with `businessRoot`, `projectId`, `projects` and `changedFiles` for resolution and linking. Setup reports `cache` and `changedFiles`. `MISSING` is exit 0 with `reason` and `changedFiles`. `BLOCKED` is exit 2 with `reason` and `changedFiles`. A failed link may leave a partial write. Verify both sides and retry the authorized link to complete the missing side.

Project `.local-memory.toml`:

```toml
[business_memory]
path = "../business-memory"

[project]
id = "project:web"
```

Business Memory `.local-memory.toml`:

```toml
[projects."project:web"]
path = "../web"
```

Resolve paths relative to the containing root. Keep caches outside Git tracking and shared indexes. Preserve unrelated TOML and reject unsupported layouts rather than rewriting unknown data. Do not store credentials, personal identifiers, authorizations or active changes. Business Memory owns [actor preferences](../../business-memory/references/INDEX-RULES.md#local-actor-role). Setup creates an anonymous cache when missing. A tracked, linked or malformed configuration requires correction before use.
