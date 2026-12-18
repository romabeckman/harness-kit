# Phase 00 — Bootstrap and Resumption

Execute Bootstrap on every `run-upstream` invocation before entering any domain phase. Bootstrap resolves repositories, write/sync permissions, initiative identity (`change:<id>`), scope, execution mode, shared baseline, and working artifact availability without repeating prior discovery.

## Procedure

1. **Resolve `business-repository`, working repository, and optional `.local-memory.toml`.**
   - Require an explicit or unambiguous `business-repository` root (containing `AGENTS.md`, `README.md`, `.digest.md`, and `00-project-status/overview.md`). Never infer a domain repository from an application service directory. If the repository is uninitialized, offer `business-memory` `setup` with confirmation before proceeding.
   - Resolve the working repository root for `docs/pbb/` (defaults to the active product/design or project workspace). Do **not** place `docs/pbb/` inside `business-repository` unless the operator explicitly configures and authorizes that layout.
   - **Local project path & actor role sync (optional, non-blocking):** Read `<business-root>/.local-memory.toml` if present (as reminded by `.digest.md`). If `prompt_disabled = true` is set there, do not prompt again unless a newly registered `project:*` in scope is unmapped and the initiative needs access through Project Federation. Otherwise, compare mapped `[projects]` entries against `projects` returned for the scope and check `[actor].role` (canonical role slug per `business-memory` `DOCUMENT-CONTRACT.md`, never personal data). If `.local-memory.toml` is missing (and `projects` exist, federation or work paths are relevant, or `[actor].role` is unset) or any scoped `project:*` lacks a local path, **ask once** (combining missing local project paths and active canonical role if unset). If confirmed, write `<business-root>/.local-memory.toml` and ensure `.local-memory.toml` is listed in `<business-root>/.gitignore` (creating `.gitignore` if absent). Pass the resolved `[actor].role` (or `unknown` if declined/unset) to `business-memory` writes so it does not re-prompt. Creating `.local-memory.toml` is **never mandatory**—if the user declines, proceed normally without blocking (and optionally record `prompt_disabled = true` in `.local-memory.toml` + `.gitignore` if they do not want to be asked again).
2. **Establish write and VCS sync permissions.**
   - Confirm scoped write authorization for `business-repository` (`00-project-status/changes/` and authorized `01`–`05` consolidation) and `<work-repository>/docs/pbb/` (when PBB/prototype phases apply), plus whether VCS commit/push is authorized.
   - If writes are unauthorized, switch explicitly to **read-only facilitation** and notify the participant that outputs will not be persisted until authorized.
3. **Route scope via `memory_graph.py`.**
   - If a specific `change:<id>` was supplied, run:
     `python "<MEMORY_GRAPH>" "<business-root>" --retrieve --change <change-id>`
   - Else if scope slug(s) are known, run:
     `python "<MEMORY_GRAPH>" "<business-root>" --retrieve --scope <scope>`
   - Else run `--retrieve` (bounded scope catalog) or `--find <term>` first, then `--retrieve --scope <scope>`.
   - Record `baseline_fingerprint` (plus Git HEAD commit SHA when available and authorized) and per-record `fingerprint`s for all `global_guardrails`, `must_read`, and candidate `changes`.
4. **Disambiguate initiative (`change:<id>`): new vs. resume vs. reopen.**
   - Inspect open summaries first. When revisiting prior work or resolving historical ambiguity, follow [incremental history](../../../business-memory/references/INDEX-RULES.md#incremental-history) to retrieve reopening candidates. Resolve candidate paths relative to the business repository root.
   - **Multiple active changes in the same scope (e.g., `chg-001` and `chg-002` in `checkout`):** never guess by domain name alone and never combine separate initiatives automatically. If user intent clearly matches one `change:<id>`, select it; otherwise present one disambiguation question listing each candidate (`change-id`, title, `state`, `Latest milestone`, `Current phase`, `PBB ID`) alongside the option to create a **new** `change:<id>` or reopen a matching `archived` change.
   - **New initiative:** allocate a stable `change:<id>` (`00-project-status/changes/<slug-or-id>.md`), link at least one affected non-status canonical domain record in `memory.edges` (creating or reusing the domain anchor if authorized), set `state: "discovery"` (or `proposed` if parked before facilitation), and initialize `## UPSTREAM CHECKPOINT` at `Checkpoint revision: 1`.
5. **Resume & reconcile existing initiative (`resume` or selected active change).**
   - Refresh the packet with `--retrieve --change <change-id>` after selection and apply the same reading policy. Do not require the original user, agent, machine, or chat session.
   - Check working artifact access when `Artifact` != `none`:
     - Accessible at expected revision/path → keep `shared` (if pinned to recoverable VCS revision) or `local_only` (if unpinned/local).
     - Missing or unreachable on current machine → set/report `Artifact availability: unavailable`. Resume business discussion from the change's semantic synthesis, warn that exact PBB/prototype reproduction is unavailable, and block file-level PBB/prototype edits or final handoff until artifact access is restored.
   - Run mandatory baseline reconciliation ([../concurrency.md](../concurrency.md)): inspect `reconciliation` (`scope_baseline_drifted`, `drifted_records`, `stale_phase_candidates`, `remote_provisional`), `concurrent_changes` (`classification`), and `domain_claim_conflicts` from `--retrieve --change <change-id>`. Mark only genuinely impacted completed phases `stale` and surface active conflicts before asking new discovery questions.
6. **Confirm execution mode, align expectations, and record `M00 — Context loaded`.**
   - Confirm or infer `Mode` ([../execution-modes.md](../execution-modes.md)) and target phases.
   - In interactive mode on a new or resumed initiative, explicitly align two expectations before entering domain facilitation: (a) upstream discovery frames macro scope and the MVP—items remain open to change during delivery rather than freezing a full-project contract; and (b) confirm the concrete deliverable expected at the end of the session (e.g., vision/boundaries only, PBB backlog with PBIs, or backlog + UI prototype).
   - Persist `M00` (when writes are authorized and state changed), verify indexes with `memory_graph.py --write --expect ...` and `--check`, present a concise grounding briefing (loaded baseline, active `change-id`, milestone, concurrent changes in scope, open blockers/questions, next step), and enter the first active phase.
