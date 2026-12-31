# Graph indexes, retrieval, and unified CLI

Indexes are derived navigation, never knowledge authority or execution state. **PROHIBITED:** Hand-edit `.graph.json` files or invoke Business Memory scripts against a software project root.

## CLI reference

Run relative to the `business-memory` skill directory (Python 3.9+ standard library only; no network, Git, schedulers, or vector DB). Prefer the unified facade **`scripts/bm.py`** (existing specialized scripts remain supported directly):

| Command (`python scripts/bm.py ...`) | Underlying script | Purpose |
| --- | --- | --- |
| `retrieve <root> [--scope <s>] [--change <id>] [--impact <id>] [--expect <id>=<fp>] [--history \| --history-only <cfp>]` | `memory_graph.py --retrieve` | Read-only scoped plan, initiative resumption packet (`baseline_fingerprint`, `concurrent_changes`, `impacted_records`), impact analysis, or bounded scope catalog (without selectors). |
| `find <root> <term>...` | `memory_graph.py --find` | Read-only metadata search over ID, title, type, tags, and scopes. |
| `check <root> [--change <id>] [--expect <id>=<fp>...]` | `memory_graph.py --check` | Read-only structural, budget, and (with `--change`) live baseline/package verification. |
| `write <root> [--change <id>] [--expect <id>=<fp>...] [--prune]` | `memory_graph.py --write` | Authorized derived index generation (with file lock) followed by `--check`. `--prune` requires explicit cleanup authorization. |
| `coverage <root> [--change <id>] [--project-docs <pid>=<path>...]` | `memory_graph.py --coverage` | Read-only reachability and staging-to-canonical hygiene audit (with `--change`, splits blocking `findings` vs. non-blocking `external_findings`). |
| `pending <root> [--scope <s>...] [--change <id>]` | `memory_graph.py --pending` | Read-only inventory of `hygiene`, `active_changes`, and `domain_gaps`. |
| `snapshot <root> change:<id>` | `initiative_memory.py snapshot` | Read-only current initiative revision and concurrency fingerprint. |
| `checkpoint <root> change:<id> --candidate <op>/candidate.md --expect <fp>` | `initiative_memory.py publish-checkpoint` | Guarded atomic checkpoint-only / `M09` update (preserves initiative pointer, blocks unaccepted `01`–`08` completion, publishes indexes). |
| `reconcile-baseline <root> change:<id> [--local-only]` | `initiative_memory.py reconcile-baseline` | Atomically records live `baseline_fingerprint` in `Last reconciled revision` (and `Sync: local_only`). |
| `initiative <prepare-bootstrap\|create-bootstrap\|retrieve\|publish> <root> change:<id> ...` | `initiative_memory.py` | Full initiative bootstrap, history retrieval, and phase `01`–`08` semantic delta publication. |
| `handoff <root> <change-path> [--audit [--write-checklist]] [--artifact-root <dir>]` | `handoff.py` | Read-only handoff audit (`auto_gaps`/`human_gaps`) or consumer intake eligibility check. |
| `design <snapshot\|export\|publish\|verify\|prepare-prototype\|finalize-prototype> <root> change:<id> ...` | `business_design.py` | Guarded PBB package and UI prototype publication/verification. |
| `temp <create\|inspect\|recover\|cleanup\|cancel> <root> change:<id> ...` | `workspace_temp.py` | Managed `.temp/<change-id>/<op>/` lifecycle for atomic publications. |
| `delete <plan-delete\|delete\|recover> <root> change:<id> [--expect <fp>]` | `change_lifecycle.py` | Transactional permanent deletion of one authorized change. |
| `setup <root> --entry-root <dir>` | `setup_memory.py` | Initialize missing root orientation, indexes, and `.local-memory.toml`. |

- **Optimistic concurrency & validation:** `--expect <record-id>=<16-hex-fingerprint>` verifies normalized LF content fingerprints on `check`, `write`, and `retrieve`. Every read-only command emits compact JSON without locks. `--retrieve` packets include lightweight `pending_counts` (`hygiene`, `active_changes`, `domain_gaps`). `write` serializes via OS file locks (`fcntl` / `msvcrt`), validates all Markdown budgets and contracts, and never copies `knowledge`, `fingerprint`, or full `upstream` state into `.graph.json`.

## Derived index views (script-managed)

| Index path | Role | Key contents (never hand-edit) |
| --- | --- | --- |
| `.graph.json` (Macro) | Global routing directory | Domain-wide (`scopes: []`), cross-scope records, `project:*` federation, **active** changes, and `scopes` pointers to every Scope Graph. Omits archived changes and single-scope records. |
| `02-processes/<scope>/.graph.json` (Scope Graph, `level: "micro"`) | Scoped view | All records belonging or routed to `<scope>` (`must` or `optional`/`when`), `edges`, `changes` continuity buckets (`pending`, `in_progress`, `archived` per [CHANGE-LIFECYCLE](CHANGE-LIFECYCLE.md#continuity-buckets-and-archival)), `related_scopes`, and `projects`. Archived changes stay `optional` (never `must`). |
| `00-project-status/.graph.json` (Initiative index, `level: "initiative"`) | Active change lookup | Non-archived `changes[id]` (`path`, `scopes`, `state`, `bucket`, `documents`, active `prototype` README), reverse `documents[id]`, and active `prototypes[README]` (Git-free; `PROTOTYPE HISTORY` archived entries excluded). |

Consumers reading persisted `.graph.json` files directly must pass `bm.py check` first. `bm.py retrieve` recomputes live state from canonical records.

## Project Federation

- A `project` record may define a `memory` pointer to its Project Memory Graph (`docs/.graph.json`) and digest (`docs/.digest.md`), with repository identity and optional revision; its ID appears in the Scope Graph's `projects` array ([PROJECT-FEDERATION](PROJECT-FEDERATION.md)).
- Read a target service's `project-memory` indexes only through a separately authorized mapped checkout or connector. Check the [local user cache](#local-user-cache) first. Never guess paths, branches, or credentials, modify the cache schema, or treat the project graph as a domain store.

### Local user cache

Delegate cache setup and path mapping to [local-memory](../../local-memory/SKILL.md) after successful root orientation per its [cache contract](../../local-memory/references/cache.md). Apply only confirmed preferences under the [actor role protocol](#local-actor-role). Retrieval and review are read-only; report unavailable/stale project references as gaps.

### Local actor role

Resolve the role using the execution root's `.local-memory.toml` when its `[business-memory].path` resolves to this root. Validate roles against [canonical roles](DOCUMENT-CONTRACT.md#canonical-roles-and-lgpd-attribution).

| Condition | Resolution |
| --- | --- |
| Participant opts out / skips for this session | Use `unknown` without another prompt. Persist opt-out only if explicitly asked. |
| Participant supplies a session role | Use it for this session; save only if confirmed as local preference. |
| `[actor].prompt_disabled = true` | Skip prompt and attribute as `unknown` even if a stored role exists. |
| `[actor].role` is valid | Reuse without prompting. |
| Unresolved | Ask once in Interactive mode for write-intended work (in Orchestrated mode the caller asks and forwards it). Otherwise `unknown`, or `ai-agent` for automated consolidation. |

- Persisting opt-out sets `[actor].prompt_disabled = true` and removes `[actor].role`; saving a confirmed role clears `prompt_disabled`. Preserve unrelated settings (including project mappings). Never prompt during `retrieve`, `review`, or autonomous runs.

## Retrieval and digest

During digest curation apply [diagnostic routing](../../troubleshooting/SKILL.md#digest-routing) to the business root.

**Exact path first.** Unknown scope → `bm.py retrieve <root>` (catalog) or `bm.py find <root> <term>` — never load the macro graph or every scope. Known scope → `bm.py retrieve <root> --scope <scope>` in one pass. Never substitute recursive directory listing (`rglob`, `Get-ChildItem -Recurse`).

### Incremental history

When the original scope/change packet is retained, repeat its selectors with `--history-only <context_fingerprint>` (16-hex from that packet). After context loss or on a fresh session use `--history` (mutually exclusive). On response `mode: "history"`, replace `changes.archived` and `changes.archived_total` and keep all other fields; on `retrieve`/`change`, replace the whole packet and reconcile again.

### Read temperature

Derived at query time (`hot` | `warm` | `cold`) across all views of an ID; **NEVER** persist temperature in records, checkpoints, or graphs.

| Temperature | Selection (precedence order) | Required action |
| --- | --- | --- |
| Cold | Archived changes (even if explicitly requested) | Open only for requested history, reopening, or material historical dependency. |
| Hot | Global strategy/glossary, `read: must` routes, selected non-archived change, direct domain targets, non-archived peers sharing a target or linked in either direction | Read full canonical record once; reconcile conflicts/dependencies before writing. |
| Warm | Remaining scope members, optional routes, one-hop neighbors, projects, scope-only peers | Inspect metadata; open when `when` matches, evidence is needed, or overlap is unclear. Missing optional context alone never blocks work. |

- Inspect all `changes.in_progress` and `changes.pending` summaries; use `--change <id>` for the full checkpoint. Compare Warm excerpts (`summary` <= 240, `current_state` <= 120, `blockers` <= 120 chars; truncated with `…`) against proposed behavior and open source when overlap is possible. Resolve Warm `concurrent_changes` summaries by `id` in `changes.in_progress`/`pending`.
- `changes.archived` defaults to `[]` (`changes.archived_total` counts scoped archives); pass `--history` for candidates linked to `must_read` or direct targets, or use `find`/`--impact` for other history.
- Within mixed documents, use `[Effective]` clauses for current behavior and pending/superseded notes for planning/rationale. Never infer expiry from age.
- Domain-wide records outside strategy/glossary (e.g., cross-product `DESIGN.md`/`EXPERIENCE.md`, governance) must route `read: must|optional` to governed scopes, else they appear only in catalog `domain_wide`.
- **Root `.digest.md` (`<= 5,000` LF chars, `< 60` lines):** REQUIRED pointers to `.graph.json`, `00-project-status/overview.md`, and a reminder to read `.local-memory.toml` when `[business-memory].path` points here. Summarize purpose, cross-cutting constraints, status pointer, routing, and actual content-change date if supplied; omit volatile lists/counts.

## Publication

1. Pre-write validation enforces Markdown limits, canonical metadata, unique IDs, typed/unique edges, existing targets, reading policies, and scope membership.
2. Deterministic JSON skips rewriting unchanged bytes. Writers serialize via locks and atomic file replace; because multi-file index writes are not transactional, rerun `bm.py check` after any failure or concurrent manual edit.
3. `bm.py write` reports obsolete Scope Graphs; pass `--prune` only with explicit cleanup authorization. Structural errors block publication; semantic evidence/authority remain separate checks.

For discovery edges/Nano lookup see [DISCOVERY.md](DISCOVERY.md#mapping). For operational/historical routing see [KNOWLEDGE-LIFECYCLE.md](KNOWLEDGE-LIFECYCLE.md#recovery).

## Business Design verification

Use `bm.py check <root> --change change:<id>` for active publication and formal intake to verify package entry, local links, prototype ownership, and review state. Legacy attachment references require [migration](CONSOLIDATION-RULES.md#import-a-working-package) before scoped publication. Use `bm.py write <root> --change change:<id>` after checkpoint-only edits.
