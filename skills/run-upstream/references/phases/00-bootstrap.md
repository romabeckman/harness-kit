# Phase 00 — Bootstrap and Resumption

Execute Bootstrap on every `run-upstream` invocation before entering any domain phase. Bootstrap resolves repositories, write/sync permissions, initiative identity (`change:<id>`), scope, execution mode, shared baseline, and working artifact availability without repeating prior discovery.

## Procedure

1. **Resolve `business-repository`, working repository, and optional `.local-memory.toml`.**
   - Require an explicit or unambiguous `business-repository` root (containing `AGENTS.md`, `README.md`, `.digest.md`, and `00-project-status/overview.md`). Never infer a domain repository from an application service directory. If the repository is uninitialized, offer `business-memory` `setup` with confirmation before proceeding.
   - Use the business root for persistent deliverables. For PBB phases, resolve a writable working root separate from business-memory (the authorized project workspace or an isolated temporary workspace).
   - Request optional local mappings through business-memory.
2. **Establish write and VCS sync permissions.**
   - Confirm scoped write authorization for the change, Business Design attachments, and applicable consolidation in `01`–`05`, plus whether VCS commit/push is authorized.
   - If writes are unauthorized, switch explicitly to **read-only facilitation** and notify the participant that outputs will not be persisted until authorized.
3. Request [business-memory](../../../business-memory/SKILL.md) retrieval by qualified change ID, scope or bounded catalog. Relay role and project mapping questions per its [actor protocol](../../../business-memory/references/INDEX-RULES.md#project-federation). Confirm any local settings changes separately.
4. Select a new, active or archived initiative from the returned summaries. For ambiguous matches, present the candidate IDs, titles, phases and milestones and ask which to resume or whether to start a new change. In Autonomous mode report unresolved ambiguity. Request creation with its scope and domain anchor or authorized reopening through business-memory.
5. On resume apply [conflict routing](../concurrency.md). Ask the engine to verify persisted attachments independently. Request migration of an explicitly linked legacy source only when the corresponding persistent artifact is missing. Resolve stale working locators to verified attachments first.
6. Confirm or infer [execution mode](../execution-modes.md), expected deliverable and scope boundaries. Explain that MVP scope may evolve during delivery. Request M00 when state changes and present the active initiative, gaps and next action.

## Work on a PBB package

Request the [working copy](../memory-integration.md) before editing. For new work ask pbb-design to propose an unused ID under its naming rules and have business-memory confirm availability. Send the selected slice, exact working directory, stable ID, scope, context and prior answers to [pbb-design](../../../pbb-design/SKILL.md). Route its validated result through the common facilitation cycle. Keep unrelated project packages outside the initiative.
