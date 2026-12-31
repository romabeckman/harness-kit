# Project record and federation

Path: `00-project-status/projects/<project-key>.md`. Extends base metadata with required `repository` (confirmed identity or `null`) and optional `memory` object with exact keys `graph`, `digest`, `revision` (string or `null`).

````markdown
# Payment service

```memory
{"id":"project:payment-service","type":"project","scopes":["payment","billing"],"repository":"company/payment-service","memory":{"graph":"docs/.graph.json","digest":"docs/.digest.md","revision":null}}
```

## RESPONSIBILITY
Business capabilities and boundaries, with canonical references.

## CURRENT STATE
Verified delivery/development summary and active change IDs; distinguish planned from operational. Record checked revision and stale/unknown status.

## EVIDENCE
Repository, project-memory and actual delivery sources as applicable.
````

- **PROHIBITED:** Supply a federation pointer when `repository` identity is unknown, traverse outside root, implicitly clone, or write to external projects. Resolve remote references through an authorized checkout or connector. `project-memory` owns technical memory.

## Local project link reconciliation

- Keep the canonical project record and local `.local-memory.toml` links as separate artifacts. The project record stores confirmed repository identity or `null`; local caches store machine-specific checkout paths.
- During project registration, inspect the canonical project record and both local cache directions by the same `project:<id>`. When the checkout path is known and authorized, link it via `local-memory` `link` per the [cache contract](../../local-memory/references/cache.md).
- If the project record exists but the local link is missing, ask whether to create the local link and explain the risk that project-context lookup, memory recording, or future sync may fail or report errors while it is absent.
- If the local link exists but the project record is missing, ask whether to create the canonical record and explain the risk that the local mapping alone is invisible to Business Memory federation and may cause memory recording or sync errors.
- If IDs or paths disagree, ask whether to repair the mismatched side; never overwrite either side silently.
- A missing Git remote does not block a local path link. Use the user-confirmed `project:<id>` and checkout path; keep `repository: null` until repository identity is verified.
- A failed or declined local link does not block an authorized canonical project record write. Report the mismatch as `linked`, `not_authorized`, or `blocked` with the reason and risk. Do not report project registration as fully linked.
- Never store machine-specific absolute checkout paths in the canonical project record. Do not start `sync` as part of registration.
