# Phase 00 — Bootstrap and Resumption

Execute Bootstrap on every `run-upstream` invocation before entering any domain phase. Bootstrap resolves repositories, write/sync permissions, initiative identity (`change:<id>`), scope, execution mode, shared baseline, and working artifact availability without repeating prior discovery.

## Procedure

1. **Resolve `business-repository`, working repository, and optional `.local-memory.toml`.**
   - Require an explicit or unambiguous `business-repository` root (containing `AGENTS.md`, `README.md`, `.digest.md`, and `00-project-status/overview.md`). Never infer a domain repository from an application service directory. If the repository is uninitialized, offer `business-memory` `setup` with confirmation before proceeding.
   - Use the business root for persistent deliverables. For PBB phases, resolve a writable working root separate from business-memory (the authorized project workspace or an isolated temporary workspace).
   - Read `<business-root>/.local-memory.toml` if present, as indicated by `.digest.md`.
2. **Establish write and VCS sync permissions.**
   - Confirm scoped write authorization for the change, Business Design attachments, and applicable consolidation in `01`–`05`, plus whether VCS commit/push is authorized.
   - If writes are unauthorized, switch explicitly to **read-only facilitation** and notify the participant that outputs will not be persisted until authorized.
3. **Route scope via `memory_graph.py`.**
   - If a specific `change:<id>` was supplied, run:
     `python "<MEMORY_GRAPH>" "<business-root>" --retrieve --change <change-id>`
   - Else if scope slug(s) are known, run:
     `python "<MEMORY_GRAPH>" "<business-root>" --retrieve --scope <scope>`
   - Else run `--retrieve` (bounded scope catalog) or `--find <term>` first, then `--retrieve --scope <scope>`.
   - Record `baseline_fingerprint` (plus Git HEAD commit SHA when available and authorized) and per-record `fingerprint`s for all `global_guardrails`, `must_read`, and candidate `changes`.
4. **Resolve the participant role and local project mappings.**
   - Resolve the session role before the first initiative write using the [canonical actor role protocol](../../../business-memory/references/INDEX-RULES.md#project-federation). Apply the role prompt independently of `[projects]` and file existence. An existing `.local-memory.toml` without `[actor].role` still triggers the question when the protocol permits it. Ask one question in plain language, for example, “What role are you participating in for this initiative?” Pass the resolved role or the protocol's fallback explicitly to `business-memory` writes.
   - For local project paths, compare `[projects]` with the projects returned for the scope. In an interactive session with writes authorized, ask once for relevant missing paths. Honor `prompt_disabled = true` unless a newly registered project in scope is unmapped and access through Project Federation is required.
   - Save the role or paths in `.local-memory.toml` only with confirmation. Preserve existing settings and ensure `.local-memory.toml` is listed in `.gitignore`. Continue if the participant declines to save. Record `prompt_disabled = true` only if the participant asks to suppress future prompts and authorizes saving that preference.
5. **Disambiguate initiative (`change:<id>`): new vs. resume vs. reopen.**
   - Inspect open summaries first. When revisiting prior work or resolving historical ambiguity, follow [incremental history](../../../business-memory/references/INDEX-RULES.md#incremental-history) to retrieve reopening candidates. Resolve candidate paths relative to the business repository root.
   - **Multiple active changes in the same scope (e.g., `chg-001` and `chg-002` in `checkout`):** never guess by domain name alone and never combine separate initiatives automatically. If user intent clearly matches one `change:<id>`, select it; otherwise present one disambiguation question listing each candidate (`change-id`, title, `state`, `Latest milestone`, `Current phase`, `PBB ID`) alongside the option to create a **new** `change:<id>` or reopen a matching `archived` change.
   - **New initiative:** allocate a stable `change:<id>` (`00-project-status/changes/<slug-or-id>.md`), link at least one affected non-status canonical domain record in `memory.edges` (creating or reusing the domain anchor if authorized), set `state: "discovery"` (or `proposed` if parked before facilitation), and initialize `## UPSTREAM CHECKPOINT` at `Checkpoint revision: 1`.
6. **Resume & reconcile existing initiative (`resume` or selected active change).**
   - Refresh the packet with `--retrieve --change <change-id>` after selection and apply the same reading policy. Do not require the original user, agent, machine, or chat session.
   - Resolve `Artifact` (PBB entry) and `Prototype` (prototype README) independently under the business root or at its pinned revision. Prefer the persisted files for every phase. If the checkpoint still references a working package or prototype, import only the exact linked source using [Business Memory import](../../../business-memory/references/CONSOLIDATION-RULES.md#import-a-working-package) before consuming it. If the source is unavailable, record the gap and continue with independent canonical evidence.
     - For a PBB, keep `shared` when pinned to a recoverable business-memory revision or `local_only` when unpinned. For a missing PBB, preserve its locator (or derive the expected Business Design entry from its ID), mark `Artifact availability: unavailable`, and block package-dependent work.
     - For a missing prototype, record the gap and block prototype-dependent work. For an existing prototype, continue using its own locator even when the PBB is unavailable. Resolve and verify both the README and its entry assets before claiming the prototype is accessible.
   - Run mandatory baseline reconciliation ([../concurrency.md](../concurrency.md)): inspect `reconciliation` (`scope_baseline_drifted`, `drifted_records`, `stale_phase_candidates`, `remote_provisional`), `concurrent_changes` (`classification`), and `domain_claim_conflicts` from `--retrieve --change <change-id>`. Mark only genuinely impacted completed phases `stale` and surface active conflicts before asking new discovery questions.
7. **Confirm execution mode, align expectations, and record `M00 - Context loaded`.**
   - Confirm or infer `Mode` ([../execution-modes.md](../execution-modes.md)) and target phases.
   - In interactive mode on a new or resumed initiative, explicitly align two expectations before entering domain facilitation: (a) upstream discovery frames macro scope and the MVP—items remain open to change during delivery rather than freezing a full-project contract; and (b) confirm the concrete deliverable expected at the end of the session (e.g., vision/boundaries only, PBB backlog with PBIs, or backlog + UI prototype).
   - Persist `M00` (when writes are authorized and state changed), verify indexes with `memory_graph.py --write --expect ...` and `--check`, present a concise grounding briefing (loaded baseline, active `change-id`, milestone, concurrent changes in scope, open blockers/questions, next step), and enter the first active phase.

## Work on a PBB package

1. For a new PBB, choose its ID per [PBB output location](../../../pbb-design/SKILL.md#output-location). For an existing PBB, resolve its persisted package before editing and seed an isolated working package with the same ID. Preserve companions and any linked variants needed for this slice. Map the links for the working layout. Record the Business Design revision or file fingerprints used as the input in session context.
2. Pass the exact working root, package ID, change, requested slice, interaction mode and scoped context to `pbb-design`. Apply any phase-local PBB edits to that working package. Keep old local packages out of the seed unless explicitly selected for import. When the persisted package is missing, follow the bootstrap availability gate.
3. Use the returned working package as the source for [Business Memory import](../../../business-memory/references/CONSOLIDATION-RULES.md#import-a-working-package). Advance, resume, and hand off using the persisted files. On import failure, record the pending artifact and affected phase in the change. Keep working output recoverable for an explicit retry.
