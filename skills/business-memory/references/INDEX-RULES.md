# Macro, micro, initiative and nano routing

Indexes are derived navigation, never knowledge authority or execution state. **PROHIBITED:** Hand-edit `.graph.json` files or invoke `memory_graph.py` against a software project root.

## CLI reference (`scripts/memory_graph.py`)

Run relative to the `business-memory` skill directory (Python 3.9+ standard library only; no network, Git, schedulers, vector DB, or runtime integration):

| Command | Mode & purpose |
| --- | --- |
| `python scripts/memory_graph.py <domain-root> --retrieve --scope <scope>` | Read-only scoped retrieval plan (`baseline_fingerprint`, record `fingerprint`s, `upstream` checkpoint summaries). Without selectors, returns only a bounded scope catalog. |
| `python scripts/memory_graph.py <domain-root> --retrieve --change <change-id> [--scope <scope>]` | Read-only initiative resumption packet: target change metadata/fingerprint/`upstream` checkpoint, `impacted_records` fingerprints, `concurrent_changes` sharing scopes or target records, and scoped context. |
| `python scripts/memory_graph.py <domain-root> --retrieve --impact <record-id> [<record-id>...] [--scope <scope>]` | Read-only impact analysis across canonical records, affected scopes, and active/pending/archived changes. |
| `python scripts/memory_graph.py <domain-root> --find <term> [<term>...]` | Read-only metadata search over ID, title, type, tags, and scopes when scope is unknown. |
| `python scripts/memory_graph.py <domain-root> --write [--change <change-id>] [--expect <id>=<fingerprint>...] [--prune]` | Authorized index generation followed by `--check`. Passing `--change <change-id>` on `--write` or `--check` additionally verifies live `Baseline snapshots` and 16-hex `Last reconciled revision` parity when the change records `M09` / `Handoff: completed`. |
| `python scripts/memory_graph.py <domain-root> --check [--change <change-id>] [--expect <id>=<fingerprint>...]` | Read-only structural validation. |

- **Valid flags (strictly):** `--check`, `--write`, `--prune`, `--retrieve`, `--scope`, `--change`, `--impact`, `--expect`, `--find`.
- **Optimistic concurrency:** `--expect <record-id>=<16-hex-fingerprint>` (repeatable on `--check`, `--write`, `--retrieve`) verifies normalized LF content fingerprints before reading or publishing indexes.
- **Validation & locking:** Every mode validates source Markdown budgets, `UPSTREAM CHECKPOINT` contracts, and canonical metadata. `--check`, `--retrieve`, and `--find` never write, require no locks, and emit compact JSON. `--write` uses cross-platform file locking (`fcntl` on POSIX, `msvcrt` on Windows). Persisted `.graph.json` v1 schemas never copy `knowledge`, `fingerprint`, or full `upstream` state.

## Macro (root `.graph.json`)

- Global orientation and routing directory: indexes domain-wide records (`scopes: []`), cross-scope/multi-scope records (`len(scopes | routing) > 1`), `project:*` federation records, and **active** (`pending` / `in_progress`) `change` records, plus `scopes` routing pointers to every `02-processes/<scope>/.graph.json`.
- **Excluded from Macro (live in Micro):** `archived` changes and strictly single-scope intra-scope records (and edges touching excluded nodes) are omitted from `.graph.json` so the global index never grows unboundedly with delivery history or local scope rules; `--check` still validates all Markdown records under `00`–`05`.
- `nodes` carry `id`, `type`, `title`, `path`, `scopes`, `tags`; `edges` carry `source`, `target`, `relation` between Macro nodes; `scopes` lists all scope IDs and micro graph paths.
- Paths are repository-relative POSIX strings, never absolute or escaping root. Stable IDs resolve across directories.
- **PROHIBITED:** Store full rules, source code paths, body text, evidence, or development state in the macro. Binary and generated prototype assets are reached through owning Markdown.

## Micro (`02-processes/<scope>/.graph.json`)

- Detailed scope index: derived view of all documents belonging to that scope (single-scope, cross-scope, and domain-wide records explicitly routed to it). A domain-wide route must target an existing scope established by a scoped record; it cannot create a micro on its own.
- Each `nodes` item carries `ref` (canonical ID), `type`, `path` (repository-relative Markdown path so callers need not re-join macro), and reading policy (`must` or `optional`/`when`), alongside full scope `edges` (including intra-scope and archived-change edges), `changes` continuity buckets (`pending`, `in_progress`, `archived` IDs per [state rules](STATE-RULES.md#continuity-buckets-and-archival)), `related_scopes`, and `projects` (in-scope project records plus project IDs transitively referenced by in-scope `change` records).
- Archived changes (`00-project-status/changes/archived/`) remain in `nodes` (`read: optional`, default `when: "Historical consultation of archived change"`) and `changes.archived` for historical lookup and reopening without inflating default active reads; archived records **cannot** use `read: must`.
- Cross-scope edges indicate related scope routes. A multi-scope document keeps one canonical path and multiple micro routes. The v1 generator uses the fixed micro path to avoid a second scope registry; `02-processes/<scope>/` need not contain a process document.
- `--retrieve` recomputes from canonical records and never reads persisted micro files; persisted micro files serve consumers without Python and must pass `--check` before use.

## Initiative index (`00-project-status/.graph.json`)

Use this repository-wide view for direct lookups of pending and in-progress changes and their documents. Use `--retrieve --change <id>` to resume and reconcile live state. Use `--retrieve --impact <record-id>` for contextual or historical impact.

| v1 field | Lookup |
| --- | --- |
| `level` | `initiative`. |
| `changes[change-id]` | Canonical `path`, `scopes`, lifecycle `state`, continuity `bucket`, explicit `documents` (`ref`, `relation`), and the persisted `prototype` README path or `null`. |
| `documents[record-id]` | Canonical `path` and reverse change IDs in `pending` and `in_progress`. |
| `prototypes[README path]` | Change IDs whose checkpoint references that existing Business Memory attachment. |

Derive document links only from typed `memory.edges` to non-change records. Leave shared scope, reading policy, and cross-change links to Micro and live retrieval. Exclude archived changes from this view. Resolve attached prototype READMEs through the `Prototype` locator under `03-product/design/prototypes/`. Keep temporary `docs/pbb/` prototype references in `EVIDENCE` and `TRACEABILITY` as provenance. `--write` publishes the index, including an empty view when no changes qualify. `--check` reports missing or stale output before consumers read it.

## Nano (optional federation)

- A `project` record may define `memory` (see `STATE-RULES.md`) with repository identity, pinned revision if known, `docs/.graph.json`, and `docs/.digest.md`; its ID appears in the scope's micro `projects` array.
- Resolve the project record from the macro and read the target service's `project-memory` indexes only through a separately authorized mapped checkout or connector (check `<business-root>/.local-memory.toml` first when present; never guess checkout path, branch, or credentials; never modify its schema or treat its local graph as a domain store). Creating `.local-memory.toml` is optional and must stay listed in `.gitignore`.
- **Local actor role (`.local-memory.toml`):** `<business-root>/.local-memory.toml` may also store `[actor]` with `role = "<canonical-role>"` (per [DOCUMENT-CONTRACT](DOCUMENT-CONTRACT.md#canonical-roles-and-lgpd-attribution), never personal names/emails). Resolution order for authorized write operations: explicit session role -> `.local-memory.toml` `[actor].role` -> ask once in interactive mode when missing and `prompt_disabled != true` (saving to `.local-memory.toml` + `.gitignore` if confirmed, or falling back to `unknown`). Never prompt or write `.local-memory.toml` in read-only (`retrieve`, `review`) or autonomous runs (use `unknown`, or `ai-agent` for automated consolidation).
- Inspect the actual revision and record unavailable/stale references as gaps. Index generation checks pointer shape only, not external availability; a missing pointer does not invalidate local domain routing.

## Retrieval and digest

**Exact path first.** If scope is unknown, run `--retrieve` without `--scope` (catalog: orientation, strategy/glossary guardrails, per-scope counts, unrouted domain-wide titles) or `--find <term>` — never load the macro graph or every scope. Otherwise run `--retrieve --scope <scope>` in one pass. Never substitute recursive directory listing (`rglob`, `Get-ChildItem -Recurse`) for graph retrieval.

| Output field | Contents and reading rule |
| --- | --- |
| `global_guardrails` | Only `01-business/strategy/*` and `01-business/glossary/*`; **read in full**. |
| `must_read` | Records routed `read: must` to the scope (including explicitly routed domain-wide records); **read in full**. |
| `changes.in_progress` | Active changes in scope; **read in full**. |
| `changes.archived` | Only archived changes with an edge to a `must_read` record (reopening candidates); `archived_total` counts all. Use `--find` for other history. |
| `optional_read` | Explicit `read: optional` routes; read when `when` applies. |
| `scope_index` | Other scope members without a routing condition; titles only, open on demand. |
| `one_hop_related` | Neighbors of guardrails, `must_read`, and in-progress changes not listed elsewhere; titles only. |

- Domain-wide records outside strategy and glossary (e.g., `DESIGN.md`, `EXPERIENCE.md`, governance rules) are not mandatory for all scopes: route them `read: must` or `read: optional` to governed scopes, else they appear only in catalog `domain_wide`.
- Consult nano only for implementation or verification questions. Never load all scopes or repeat global orientation per agent. If indexes are stale, inspect scoped metadata directly, report the gap, and rebuild only with authorization.
- **Root `.digest.md` (`<= 5,000` LF chars, `< 60` lines):** **REQUIRED** explicit pointers to `.graph.json` and `00-project-status/overview.md`, plus a fixed reminder to read `.local-memory.toml` if present (optional local project path mapping); summarize domain purpose, consequential cross-cutting constraints, status pointer, routing (`.graph.json` -> scoped graphs -> optional project pointers), and actual content-change date if supplied. Omit full backlogs, task counts, exhaustive file lists, and mirrored volatile facts. Never refresh dates solely to show activity.

## Publication

1. Pre-write validation checks whole-file Markdown limits, canonical metadata, unique IDs, typed/unique edges, existing targets, reading policies, and scope membership. Verify state separately.
2. Deterministic JSON sorts IDs and edges; unchanged byte payloads are not rewritten.
3. Cooperating writers serialize via locks, recheck source/index snapshots, and replace changed files atomically. Because multi-file index writes are **not transactional**, rerun `--check` after any failure or concurrent manual edit before relying on indexes.
4. `--write` reports but does not delete obsolete micro indexes. Inspect reported paths and pass `--write --prune` **only** with explicit cleanup authorization; `--prune` removes only recognized v1 indexes and removes their immediate scope directory only if empty. Malformed or unrecognized files require manual review; structural errors block publication. External links, evidence support, business authority, and delivery remain separate semantic checks.
