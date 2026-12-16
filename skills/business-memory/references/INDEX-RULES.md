# Macro, micro and nano routing

Indexes are derived navigation, not knowledge authority or execution state. Use `scripts/memory_graph.py` from this skill: `python scripts/memory_graph.py <domain-root> --write` (authorized writes only), followed by `--check`. Both validate source Markdown budgets and build from canonical metadata; the check never writes. Python 3.9+ standard library only; publication uses cross-platform file locking (`fcntl` on POSIX, `msvcrt` on Windows), while `--check` does not require locking. No network access, Git operations, schedulers, vector database or runtime integration. Do not invoke against a software project root.

## Macro (root `.graph.json`)

Index every managed Markdown record across all six areas, including status records; root AGENTS.md, README.md and .digest.md are separate orientation entrypoints. `nodes` contain id/type/title/path/scopes/tags; `edges` contain source/target/relation. `scopes` lists scope IDs and their micro graph paths. Paths are repository-relative POSIX strings, never absolute or escaping the root. Stable IDs resolve across directories. The macro does not contain full rules, source code paths, body text, evidence or development state. Binary and generated prototype assets are reached through owning Markdown.

## Micro (`02-processes/<scope>/.graph.json`)

A micro is a derived view of documents tagged with that scope, plus domain-wide records explicitly routed to it. Store a list of canonical ID references with reading policy (`must` or `optional`/`when`), local relations, related scope IDs and project references (`projects` includes in-scope project records plus any project IDs transitively referenced by in-scope `change` records). Resolve IDs using the macro; no duplicate document contents. Cross-scope edges indicate related scope routes. A document with multiple scopes has one canonical path and multiple micro routes. The v1 generator uses the fixed micro location to avoid a second scope registry; the process folder need not have a process document. A domain-wide route must target a scope established by a scoped record; it cannot create a micro on its own.

## Nano (optional federation)

A project record may include `memory` (see STATE-RULES.md) with repository identity, pinned revision if known, graph `docs/.graph.json` and digest `docs/.digest.md`. Its ID is listed in the scope's micro `projects` array. Resolve the project record from the macro. Use the actual service's project-memory indexes (do not modify their schema or call their local graph a new canonical store). Only access a separately authorized mapped checkout or connector; never guess checkout path, branch, or credentials. Resolve both target paths against that repository, inspect the actual revision, and record unavailable/stale references as gaps. Index generation checks pointer shape, not external availability. Nano is optional; a missing pointer does not invalidate local domain routing.

## Retrieval and digest

Exact path first; otherwise AGENTS.md, root .digest.md, macro, matching micro, relevant canonical records. Also look for applicable macro records with `scopes: []` by ID, tags, title, or one-hop relationship; do not load every global record. Expand dependencies and optional reads only when they affect the task. Consult nano only for implementation or verification questions. Do not load all documents from every scope or repeat global orientation for each agent. If indexes are stale, inspect scoped metadata directly, report the gap and rebuild only with authorization.

The digest is a small orientation layer (<=5,000 characters, <60 lines): domain purpose, consequential cross-cutting constraints, current status pointer, routing (`.graph.json` then scoped graph and optional project pointers), and date of actual content change if supplied. No full backlog, task counts, lists of every file, or mirrored facts. Point to canonical status for volatile information. Do not update dates just to show activity.

## Publication

Before index writes, validate whole-file Markdown limits, canonical metadata, unique IDs, typed/unique edges, existing targets, reading policies and scope membership. Verify state separately. Generate deterministic JSON with sorted IDs and edges; compare bytes and do not rewrite unchanged indexes. Cooperating writers serialize publication; the tool rechecks source and index snapshots before publishing and replaces each changed file atomically. This is not a multi-file transaction: after failure or concurrent manual edits, rerun `--check` before relying on the indexes.

`--write` reports but does not delete obsolete micro indexes. Inspect the reported paths and use `--write --prune` only with explicit cleanup authorization. Prune only recognized v1 indexes, and remove their immediate scope directory only if empty. Malformed or unrecognized files require manual review; structural errors stop publication. External links, actual evidence support, business authority and delivery are separate semantic checks.
