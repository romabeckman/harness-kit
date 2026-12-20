# Macro Graph, Scope Graph, Initiative Graph, and Project Federation

Indexes are derived navigation, never knowledge authority or execution state. **PROHIBITED:** Hand-edit `.graph.json` files or invoke `memory_graph.py` against a software project root.

## CLI reference (`scripts/memory_graph.py`)

Run relative to the `business-memory` skill directory (Python 3.9+ standard library only; no network, Git, schedulers, vector DB, or runtime integration):

| Command | Mode & purpose |
| --- | --- |
| `python scripts/memory_graph.py <domain-root> --retrieve --scope <scope> [--history]` | Read-only scoped retrieval plan (`baseline_fingerprint`, record `fingerprint`s, `upstream` checkpoint summaries). Without selectors, returns only a bounded scope catalog. |
| `python scripts/memory_graph.py <domain-root> --retrieve --change <change-id> [--scope <scope>] [--history]` | Read-only initiative resumption packet: target change metadata/fingerprint/`upstream` checkpoint, `impacted_records` fingerprints, `concurrent_changes` sharing scopes or target records, and scoped context. |
| `python scripts/memory_graph.py <domain-root> --retrieve --impact <record-id> [<record-id>...] [--scope <scope>]` | Read-only impact analysis across canonical records, affected scopes, and active/pending/archived changes. |
| `python scripts/memory_graph.py <domain-root> --find <term> [<term>...]` | Read-only metadata search over ID, title, type, tags, and scopes when scope is unknown (does not scan body prose or glossary synonyms). |
| `python scripts/memory_graph.py <domain-root> --write [--change <change-id>] [--expect <id>=<fingerprint>...] [--prune]` | Authorized index generation followed by `--check`. Passing `--change <change-id>` on `--write` or `--check` additionally verifies live `Baseline snapshots` and 16-hex `Last reconciled revision` parity when the change records `M09` / `Handoff: completed`. |
| `python scripts/memory_graph.py <domain-root> --check [--change <change-id>] [--expect <id>=<fingerprint>...]` | Read-only structural validation. |

- **Valid flags (strictly):** `--check`, `--write`, `--prune`, `--retrieve`, `--scope`, `--change`, `--impact`, `--history`, `--history-only`, `--expect`, `--find`.
- **Optimistic concurrency:** `--expect <record-id>=<16-hex-fingerprint>` (repeatable on `--check`, `--write`, `--retrieve`) verifies normalized LF content fingerprints before reading or publishing indexes.
- **Validation & locking:** Every mode validates source Markdown budgets, `UPSTREAM CHECKPOINT` contracts, and canonical metadata. `--check` validates structure, budgets, and derived index topology (not body-text hashes of single-scope records; use `--retrieve --change <id>` for live `fingerprint` drift detection). `--check`, `--retrieve`, and `--find` never write, require no locks, and emit compact JSON. `--write` uses cross-platform file locking (`fcntl` on POSIX, `msvcrt` on Windows). Persisted `.graph.json` v1 schemas never copy `knowledge`, `fingerprint`, or full `upstream` state.

## Macro (root `.graph.json`)

- Global orientation and routing directory: indexes domain-wide records (`scopes: []`), cross-scope/multi-scope records (`len(scopes | routing) > 1`), `project:*` federation records, and **active** (`pending` / `in_progress`) `change` records, plus `scopes` routing pointers to every `02-processes/<scope>/.graph.json`.
- Scope Graphs retain `archived` changes and strictly single-scope records. The Macro Graph omits those nodes and their edges to limit growth from delivery history and local rules. `--check` validates all Markdown records under `00`-`05`.
- `nodes` carry `id`, `type`, `title`, `path`, `scopes`, `tags`. `edges` carry `source`, `target`, `relation` between Macro nodes. `scopes` lists all scope IDs and Scope Graph paths.
- Paths are repository-relative POSIX strings, never absolute or escaping root. Stable IDs resolve across directories.
- **PROHIBITED:** Store full rules, source code paths, body text, evidence, or development state in the macro. Binary and generated prototype assets are reached through owning Markdown.

## Scope Graph (`02-processes/<scope>/.graph.json`)

- Derived view of all documents belonging or explicitly routed to a scope. A domain-wide route must target a scope established by a scoped record. The persisted v1 format uses `level: "micro"` for compatibility.
- Each `nodes` item carries `ref` (canonical ID), `type`, `path` (repository-relative Markdown path so callers need not re-join macro), and reading policy (`must` or `optional`/`when`), alongside full scope `edges` (including intra-scope and archived-change edges), `changes` continuity buckets (`pending`, `in_progress`, `archived` IDs per [state rules](STATE-RULES.md#continuity-buckets-and-archival)), `related_scopes`, and `projects` (in-scope project records plus project IDs transitively referenced by in-scope `change` records).
- Archived changes (`00-project-status/changes/archived/`) remain in `nodes` (`read: optional`, default `when: "Historical consultation of archived change"`) and `changes.archived` for historical lookup and reopening without inflating default active reads; archived records **cannot** use `read: must`.
- Cross-scope edges indicate related scope routes. A multi-scope document keeps one canonical path and multiple Scope Graph routes. The v1 generator uses the fixed Scope Graph path. `02-processes/<scope>/` can contain just the index.
- `--retrieve` recomputes from canonical records. Consumers that read the persisted Scope Graph directly must pass `--check` before use.

## Initiative index (`00-project-status/.graph.json`)

Use this repository-wide view for direct lookups of pending and in-progress changes and their documents. Use `--retrieve --change <id>` to resume and reconcile live state. Use `--retrieve --impact <record-id>` for contextual or historical impact.

| v1 field | Lookup |
| --- | --- |
| `level` | `initiative`. |
| `changes[change-id]` | Canonical `path`, `scopes`, lifecycle `state`, continuity `bucket`, explicit `documents` (`ref`, `relation`), and the persisted `prototype` README path or `null`. |
| `documents[record-id]` | Canonical `path` and reverse change IDs in `pending` and `in_progress`. |
| `prototypes[README path]` | Active change IDs whose checkpoint references that existing Business Memory attachment (**active changes and non-archived prototypes only**; `{}` after archival does not mean a `retained` attachment under `03-product/design/prototypes/` was removed). |

Derive document links only from typed `memory.edges` to non-change records. Leave shared scope, reading policy, and cross-change links to the Scope Graph and live retrieval. Exclude archived changes and prototypes marked `archived` in `## PROTOTYPE HISTORY` from this view (`changes[id].prototype` tracks the active principal prototype only; additional variants and history live in `## PROTOTYPE HISTORY`). `memory_graph.py` stays Git-free: it validates `## PROTOTYPE HISTORY` structure (lifecycle, immutable hex SHA format, mandatory reasons, `/README.md` paths) and reports orphaned prototypes on disk without calling `git`; actual commit existence checks and physical deletion belong to the `archive` operation. Resolve attached prototype READMEs through the `Prototype` locator under `03-product/design/prototypes/`. Use Business Design locators in `EVIDENCE` and `TRACEABILITY`. Resolve backlog attachments through the owning change checkpoint. `--write` publishes the index, including an empty view when no changes qualify. `--check` reports missing or stale output before consumers read it.

## Project Federation

- A `project` record may define a `memory` pointer to its Project Memory Graph (`docs/.graph.json`) and digest (`docs/.digest.md`), with the repository identity and a pinned revision if known. Its ID appears in the Scope Graph's `projects` array. See [project records](STATE-RULES.md#project-record-and-federation).
- Resolve the project record from the macro and read the target service's `project-memory` indexes only through a separately authorized mapped checkout or connector. Check the [local user cache](#local-user-cache) for an existing mapping. Never guess checkout path, branch, or credentials, modify the cache schema, or treat the project graph as a domain store.

### Local user cache

Before using an existing cache or after editing preferences run `python scripts/local_memory.py <business-root> --check`. On `BLOCKED`, ignore cached values, retain the file and report the gap. Resolve permissions independently. Use checkout mappings only within separately authorized paths. Ignore unrelated keys. A cache cannot grant access, approve scope or select the active change.

`<business-root>/.local-memory.toml` stores optional local actor preferences and project checkout mappings. Keep it outside version control and domain indexes. Do not store personal identifiers or credentials.

1. After a successful orientation `--check`, run `python scripts/local_memory.py <business-root>` for authorized `setup`. The helper ensures the root ignore rule, creates a valid TOML cache with no profile when missing, and preserves an existing cache byte for byte. It returns `{"status":"COMPLETED","cache":"created|existing"}` or `{"status":"BLOCKED","reason":"<reason>"}` with exit code 2. Do NOT output conversational text from the helper. On failure preserve the verified orientation and report the cache gap.
2. Apply only explicitly confirmed local preferences using the [actor role protocol](#local-actor-role). Verify the resulting file when applying a change. Empty actor preferences are valid. Retrieval and review are read-only. Autonomous setup may initialize an empty cache and never infers or writes a role or an opt-out.
- Inspect the actual revision and record unavailable/stale references as gaps. Index generation checks pointer shape only, not external availability. A missing pointer does not invalidate local domain routing.

### Local actor role

Resolve the role for the chosen root in this order. Use `<business-root>/.local-memory.toml` for local preferences. Validate roles against the [canonical roles](DOCUMENT-CONTRACT.md#canonical-roles-and-lgpd-attribution).

| Condition | Resolution |
| --- | --- |
| The participant opts out or skips for this session | Use `unknown` for this session without another prompt. Write a preference only if the participant explicitly asks to remember the opt-out. |
| The participant explicitly supplies a session role | Use that role for this session. Save it only if confirmed as a local preference. |
| `[actor].prompt_disabled = true` | Skip the question and attribute participant actions as `unknown`, including when a stored role is present. |
| `[actor].role` is valid | Reuse it without prompting. |
| No role or disposition is resolved | Ask once in Interactive mode for write-intended work. In Orchestrated mode the caller asks and passes the role or disposition. Otherwise use `unknown`, or `ai-agent` for automated consolidation. |

- To remember the opt-out, set `[actor].prompt_disabled = true` and remove only the saved `[actor].role`, if present. Saving a confirmed replacement role clears the opt-out. Preserve unrelated settings, including project mappings.
- Apply confirmed local preferences with authorized writes after verifying the [cache setup](#local-user-cache). If the preference cannot be saved, report that and retain the disposition for the session. Never prompt for a role during `retrieve`, `review`, or autonomous runs.

## Retrieval and digest

During digest curation apply [diagnostic routing](../../troubleshooting/SKILL.md#digest-routing) to the business root.

**Exact path first.** If scope is unknown, run `--retrieve` without `--scope` (catalog: orientation, strategy/glossary guardrails, per-scope counts, unrouted domain-wide titles) or `--find <term>` — never load the macro graph or every scope. Otherwise run `--retrieve --scope <scope>` in one pass. Never substitute recursive directory listing (`rglob`, `Get-ChildItem -Recurse`) for graph retrieval.

### Incremental history

When the original scope or change packet is still available, repeat its selectors with `--history-only <context_fingerprint>`. Use the 16-hex value from that packet. After context loss or on a fresh session use `--history`. These options are mutually exclusive.

| Response mode | Action |
| --- | --- |
| `history` | Match the retained context fingerprint. Replace both `changes.archived` and `changes.archived_total` with the returned values, including empty results. Retain all other fields. |
| `retrieve` or `change` | Replace the whole packet and reconcile again. Missing or mismatched context returns the full history lookup. |

The context fingerprint covers reused packet fields and local record revisions. Archive lists and counts refresh on each request. Keep per-record `--expect` checks for writes. Verify remote evidence separately.

### Read temperature

For `--retrieve --scope` and `--retrieve --change`, derive `temperature: "hot" | "warm" | "cold"` per record at query time. Apply the same tier across all views of an ID. NEVER persist temperature in records, checkpoints or graphs. Reading priority grants no authority or lifecycle transition.

| Temperature | Selection in precedence order | Required action |
| --- | --- | --- |
| Cold | Archived changes, including explicitly requested IDs | Open only for requested history, reopening or a material historical dependency. Preserve evidence. |
| Hot | Global strategy/glossary, `read: must` routes, selected non-archived change, direct domain targets, non-archived peers sharing a target or explicitly linked in either direction | Read each canonical record once in full. Reconcile conflicts and dependencies before writing. |
| Warm | Remaining scope members, optional routes, one-hop neighbors, projects and scope-only peers | Inspect metadata. Open when `when` matches, a decision needs evidence, or overlap needs clarification. Follow Project Federation only for project evidence. Missing optional context alone never blocks work. |

- Inspect all `changes.in_progress` and `changes.pending` summaries for selection. Use `--change <id>` for the full checkpoint. Preserve concurrency, impact and baseline checks regardless of tier.
- Compare Warm change excerpts against the proposed behavior, including limits, prerequisites and dependencies across different targets. Open the source before deciding if an excerpt suggests overlap or leaves a relevant condition unclear. Missing excerpts never establish compatibility.
- The CLI derives optional `summary` (OBJECTIVE, 240 characters), `current_state` (CURRENT STATE, 120) and `blockers` (BLOCKERS when blocked, 120). It omits redundant text and parked ideas. An ellipsis marks truncation. Keep decisive conditions early in the canonical sections.
- For a Warm entry in `concurrent_changes`, resolve summary fields by `id` in `changes.in_progress` or `changes.pending`. The concurrency entry retains its temperature and overlap fields. Entries without a matching summary and Hot entries include their summary in `concurrent_changes`.
- `changes.archived_total` counts scoped archives. `changes.archived` defaults to `[]`. Add `--history` for candidates linked to `must_read` or the selected change's direct domain targets. Use `--find` or `--retrieve --impact <id>` for other history. Direct historical relations remain visible.
- Within mixed documents, use effective clauses for current behavior. Consult pending slices and hypotheses for relevant planning, superseded clauses and retired prototypes for historical rationale. Preserve unresolved conflicts and evidence gaps. NEVER infer expiry from age.

- Domain-wide records outside strategy and glossary (e.g., cross-product `DESIGN.md`, `EXPERIENCE.md`, governance rules) are not mandatory for all scopes: route them `read: must` or `read: optional` to governed scopes, else they appear only in catalog `domain_wide`. Scoped splits (`DESIGN-<scope>.md`, `EXPERIENCE-<scope>.md`) use `scopes: ["<scope>"]` and route directly to that Scope Graph.
- Follow Project Federation for implementation, verification, or sync. Never load all scopes or repeat global orientation per agent. If indexes are stale, inspect scoped metadata directly, report the gap, and rebuild only with authorization.
- **Root `.digest.md` (`<= 5,000` LF chars, `< 60` lines):** **REQUIRED** pointers to `.graph.json`, `00-project-status/overview.md`, and a fixed reminder to read `.local-memory.toml` when present. Summarize domain purpose, consequential cross-cutting constraints, status pointer, routing (Macro Graph, Scope Graph, optional Project Federation), and actual content-change date if supplied. Omit full backlogs, task counts, exhaustive file lists, and mirrored volatile facts. Never refresh dates solely to show activity.

## Publication

1. Pre-write validation checks whole-file Markdown limits, canonical metadata, unique IDs, typed/unique edges, existing targets, reading policies, and scope membership. Verify state separately.
2. Deterministic JSON sorts IDs and edges; unchanged byte payloads are not rewritten.
3. Cooperating writers serialize via locks, recheck source/index snapshots, and replace changed files atomically. Because multi-file index writes are **not transactional**, rerun `--check` after any failure or concurrent manual edit before relying on indexes.
4. `--write` reports obsolete Scope Graphs. Pass `--write --prune` **only** with explicit cleanup authorization. Pruning removes recognized v1 Scope Graphs and their immediate scope directories if empty. Malformed or unrecognized files require manual review. Structural errors block publication. External links, evidence support, business authority, and delivery remain separate semantic checks.

For discovery edges, change isolation and Nano lookup candidates see [semantic mapping](DISCOVERY.md#mapping).

For operational and historical routing of semantic documents, see [knowledge recovery](KNOWLEDGE-LIFECYCLE.md#recovery).

## Business Design verification

Use `--retrieve --change change:<id>` to inspect legacy locators for migration. Unscoped index checks validate the graph structure. For active publication and formal intake use `--check --change change:<id>` on the selected business-memory checkout to verify the package entry, local links, prototype ownership and review state. A legacy attachment reference requires [migration](CONSOLIDATION-RULES.md#import-a-working-package) before scoped publication. Use `--write --change change:<id>` for a scoped index refresh after checkpoint-only edits.
