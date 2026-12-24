# Local cache contract

Use Python 3.11+ and run `python <local-memory>/scripts/local_memory.py <operation> <root>`. Supply existing canonical roots. The caller verifies setup authority and project identity before cache writes. The consuming workflow verifies handoff revisions before development.

| Operation | Arguments | Effect |
|---|---|---|
| `resolve` | Entry root | Read a local pointer or the Business Memory project mappings. A pointer can be returned before the caller authorizes access to its destination. |
| `check` | Entry root | From a workspace entry root, verify `[business-memory].path` and Business Memory orientation. From a service project, verify orientation and the reverse mapping. From Business Memory, inspect the local map. Validate each selected checkout separately before use. |
| `setup` | Entry root, optional `--business-root <root>` | Initialize the ignored cache, preserving saved preferences. When `--business-root` is supplied, require a direct child Business Memory root and set `[business-memory].path` in the entry-root cache. |
| `link` | Project root, `--business-root <root> --project-id project:<id> [--entry-root <workspace>]` | Save both local cache directions; a canonical Business Memory project record is optional and is never created by this operation. If no record exists, use a user-confirmed project ID. Pass `--entry-root` to validate the workspace map and save the reverse project path in that workspace's `.local-memory.toml`. Using the workspace entry root itself as the project root (`path = "."`) is an exception only for an existing single-root repository where Business Memory is its direct child and the operator confirmed that layout — never the default for a greenfield workspace alongside `business-memory/`. A project root nested inside Business Memory is invalid. Use `--replace` after confirming a moved checkout or a moved Business Memory whose old location is absent. Resolve other project-side conflicts before linking. |

Pass the actual checkout as the positional project root. Pass the common parent as `--entry-root`. Do not substitute the common parent for a project checkout merely because the user started the coding agent there.

For workspace `C:/work`, Business Memory `C:/work/memory`, and checkout `C:/work/checkout-service`, the command is:

```powershell
python <local-memory>/scripts/local_memory.py link C:/work/checkout-service --business-root C:/work/memory --entry-root C:/work --project-id project:checkout-service
```

The workspace cache stores `[projects."project:checkout-service"] path = "checkout-service"`. The checkout cache stores `[business_memory] path = "../memory"` and `[project].id = "project:checkout-service"`.

The CLI emits one JSON object. Do NOT output conversational text. `COMPLETED` is exit 0 with `businessRoot`, `projectId`, `projects` and `changedFiles` for resolution and linking. Setup reports `cache` and `changedFiles`; setup with `--business-root` also reports `businessRoot` and `businessMemoryPath`. `MISSING` is exit 0 with `reason` and `changedFiles`. `BLOCKED` is exit 2 with `reason` and `changedFiles`. A failed link may leave a partial write. Verify both sides and retry the authorized link to complete the missing side.

Workspace entry-root `.local-memory.toml`:

```toml
[business-memory]
path = "memory"
```

Resolve `path` relative to the entry root. Business Memory setup writes this mapping in the directory where the user starts Codex, Copilot, or Claude. The Business Memory directory is a direct child of that root. Keep the cache and its Git ignore rule in the entry root, never in the Business Memory directory for this layout.

When an existing single-root repository is also the entry root being linked (confirmed exception), keep both directions in this same file:

```toml
[business-memory]
path = "memory"

[business_memory]
path = "memory"

[project]
id = "project:checkout-service"

[projects."project:checkout-service"]
path = "."
```

Service project `.local-memory.toml`:

```toml
[business_memory]
path = "../business-memory"

[project]
id = "project:web"
```

Legacy standalone Business Memory `.local-memory.toml` (used only when no entry-root mapping exists):

```toml
[projects."project:web"]
path = "../web"
```

Resolve paths relative to the containing root. Keep caches outside Git tracking and shared indexes. Preserve unrelated TOML and reject unsupported layouts rather than rewriting unknown data. Do not store credentials, personal identifiers, authorizations or active changes. Business Memory owns [actor preferences](../../business-memory/references/INDEX-RULES.md#local-actor-role). Setup creates an anonymous cache when missing. A tracked, linked or malformed configuration requires correction before use.
