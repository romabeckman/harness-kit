# Macro, micro and nano routing

Indexes are derived navigation, not knowledge authority or execution state. Never hand-edit `.graph.json` files. Use `scripts/memory_graph.py` from this skill:
- `python scripts/memory_graph.py <domain-root> --retrieve --scope <scope>` (read-only scoped retrieval plan with `baseline_fingerprint`, record `fingerprint`s, and `upstream` checkpoint summaries on active/pending changes; without selectors it returns only a bounded scope catalog)
- `python scripts/memory_graph.py <domain-root> --retrieve --change <change-id> [--scope <scope>]` (read-only initiative resumption packet: target change metadata/fingerprint/`upstream` checkpoint, `impacted_records` fingerprints, `concurrent_changes` sharing scopes or target records, and scoped reading context)
- `python scripts/memory_graph.py <domain-root> --retrieve --impact <record-id> [<record-id>...] [--scope <scope>]` (read-only impact analysis across canonical records, affected scopes, and active/pending/archived changes)
- `python scripts/memory_graph.py <domain-root> --find <term> [<term>...]` (read-only metadata search over ID, title, type, tags and scopes when the scope is unknown)
- `python scripts/memory_graph.py <domain-root> --write [--change <change-id>] [--expect <id>=<fingerprint>...]` (authorized writes only; optional `--prune`; passing `--change <change-id>` on `--write` or `--check` additionally verifies live `Baseline snapshots` and 16-hex `Last reconciled revision` parity when that change records `M09` / `Handoff: completed`), followed by `--check`

Valid flags are strictly `--check`, `--write`, `--prune`, `--retrieve`, `--scope`, `--change`, `--impact`, `--expect`, and `--find`. `--expect <record-id>=<16-hex-fingerprint>` (repeatable on `--check`, `--write`, and `--retrieve`) enforces optimistic concurrency against normalized LF content fingerprints before reading or publishing indexes. All modes validate source Markdown budgets, `UPSTREAM CHECKPOINT` contracts, and canonical metadata; `--check`, `--retrieve` and `--find` never write and print compact JSON. Persisted macro and micro `.graph.json` v1 schemas never copy `knowledge`, `fingerprint`, or `upstream` state. Python 3.9+ standard library only; publication uses cross-platform file locking (`fcntl` on POSIX, `msvcrt` on Windows), while `--check` and `--retrieve` do not require locking. No network access, Git operations, schedulers, vector database or runtime integration. Do not invoke against a software project root.

## Macro (root `.graph.json`)

Index every managed Markdown record across all six areas, including status records; root AGENTS.md, README.md and .digest.md are separate orientation entrypoints. `nodes` contain id/type/title/path/scopes/tags; `edges` contain source/target/relation. `scopes` lists scope IDs and their micro graph paths. Paths are repository-relative POSIX strings, never absolute or escaping the root. Stable IDs resolve across directories. The macro does not contain full rules, source code paths, body text, evidence or development state. Binary and generated prototype assets are reached through owning Markdown.

## Micro (`02-processes/<scope>/.graph.json`)

A micro is a derived view of documents tagged with that scope, plus domain-wide records explicitly routed to it. Each `nodes` entry carries `ref` (canonical ID), `type`, `path` (repository-relative Markdown path so consumers need not re-join the macro graph), and reading policy (`must` or `optional`/`when`), alongside local `edges`, a `changes` continuity summary (`pending`, `in_progress`, `archived` change ID lists; see [state rules](STATE-RULES.md#continuity-buckets-and-archival)), `related_scopes` and `projects` (`projects` includes in-scope project records plus any project IDs transitively referenced by in-scope `change` records). Archived changes under `00-project-status/changes/archived/` remain in `nodes` (`read: optional`, default `when: "Historical consultation of archived change"`) and in `changes.archived` so they stay available for historical consultation and reopening without inflating default active reads; archived records may not use `read: must`. Cross-scope edges indicate related scope routes. A document with multiple scopes has one canonical path and multiple micro routes. The v1 generator uses the fixed micro location to avoid a second scope registry; the process folder need not have a process document. A domain-wide route must target a scope established by a scoped record; it cannot create a micro on its own. `--retrieve` recomputes from canonical records and never reads persisted micro files; they are a fallback for consumers without Python and must be checked with `--check` before use.

## Nano (optional federation)

A project record may include `memory` (see STATE-RULES.md) with repository identity, pinned revision if known, graph `docs/.graph.json` and digest `docs/.digest.md`. Its ID is listed in the scope's micro `projects` array. Resolve the project record from the macro. Use the actual service's project-memory indexes (do not modify their schema or call their local graph a new canonical store). Only access a separately authorized mapped checkout or connector; never guess checkout path, branch, or credentials. Resolve both target paths against that repository, inspect the actual revision, and record unavailable/stale references as gaps. Index generation checks pointer shape, not external availability. Nano is optional; a missing pointer does not invalidate local domain routing.

## Retrieval and digest

Exact path first. If the scope is unknown, run `--retrieve` without `--scope` (catalog: orientation, strategy/glossary guardrails, per-scope counts, unrouted domain-wide titles) or `--find <term>`; never load the macro graph or every scope. Then run `python scripts/memory_graph.py <domain-root> --retrieve --scope <scope>` to resolve `orientation`, `global_guardrails`, `must_read`, `changes` (`in_progress`, `pending`, `archived`, `archived_total`), `optional_read`, `scope_index`, `one_hop_related`, `related_scopes` and `projects` in one pass. Never substitute recursive directory listing (`rglob`, `Get-ChildItem -Recurse`) for graph retrieval.

| Output | Contents and reading rule |
| --- | --- |
| `global_guardrails` | Only `01-business/strategy/*` and `01-business/glossary/*`; read in full |
| `must_read` | Records routed `read: must` to the scope, including domain-wide records explicitly routed; read in full |
| `changes.in_progress` | Read in full |
| `changes.archived` | Only archived changes with an edge to a `must_read` record (reopening candidates); `archived_total` counts all. Use `--find` for other history |
| `optional_read` | Only explicit `read: optional` routes; read when `when` applies |
| `scope_index` | Other scope members without a routing condition; titles only, open on demand |
| `one_hop_related` | Neighbors of guardrails, `must_read` and in-progress changes not listed elsewhere; titles only |

Domain-wide records other than strategy and glossary (such as `DESIGN.md`, `EXPERIENCE.md` or governance rules) are not mandatory for every scope: route them `read: must` or `read: optional` to the scopes they govern, otherwise they appear only in the catalog `domain_wide` list. Consult nano only for implementation or verification questions. Do not load all documents from every scope or repeat global orientation for each agent. If indexes are stale, inspect scoped metadata directly, report the gap and rebuild only with authorization.

The digest is a small orientation layer (<=5,000 characters, <60 lines) and **must reference `.graph.json` and `00-project-status/overview.md`**: domain purpose, consequential cross-cutting constraints, current status pointer (`00-project-status/overview.md`), routing (`.graph.json` then scoped graphs and optional project pointers), and date of actual content change if supplied. No full backlog, task counts, lists of every file, or mirrored facts. Point to canonical status for volatile information. Do not update dates just to show activity.

## Publication

Before index writes, validate whole-file Markdown limits, canonical metadata, unique IDs, typed/unique edges, existing targets, reading policies and scope membership. Verify state separately. Generate deterministic JSON with sorted IDs and edges; compare bytes and do not rewrite unchanged indexes. Cooperating writers serialize publication; the tool rechecks source and index snapshots before publishing and replaces each changed file atomically. This is not a multi-file transaction: after failure or concurrent manual edits, rerun `--check` before relying on the indexes.

`--write` reports but does not delete obsolete micro indexes. Inspect the reported paths and use `--write --prune` only with explicit cleanup authorization. Prune only recognized v1 indexes, and remove their immediate scope directory only if empty. Malformed or unrecognized files require manual review; structural errors stop publication. External links, actual evidence support, business authority and delivery are separate semantic checks.
