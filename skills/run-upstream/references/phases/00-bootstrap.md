# Phase 00 — Bootstrap and Resumption

Execute Bootstrap on integrated invocation before entering any domain phase. Bootstrap resolves repositories, write/sync permissions, initiative identity (`change:<id>`), scope, execution mode, shared baseline, and working artifact availability without repeating prior discovery.

## Procedure

1. **Resolve the `business-repository` destination before checking initialization.**
   - Use the supplied root or an existing unambiguous domain root. If neither exists and the active workspace is empty apart from optional `.git` metadata, propose that workspace as the dedicated root. Never infer a domain repository from an application service directory. If the destination is still unresolved, ask for it in Interactive mode or report the blocker in Autonomous mode.
   - Compare the resolved directory with the [root orientation contract](../../../business-memory/references/DOCUMENT-CONTRACT.md#area-specific-ownership-rules). An empty root or missing orientation Markdown routes to setup. An inaccessible root or known structural corruption routes to [recovery](../concurrency.md).
2. **Establish write and VCS sync permissions.**
   - Confirm scoped write authorization for setup when needed, the change, Business Design attachments, and applicable consolidation in `01`-`05`. Resolve VCS commit/push authorization separately.
   - If writes are unauthorized, switch explicitly to **read-only facilitation** and notify the participant that outputs will not be persisted until authorized.
3. **Initialize an uninitialized destination before retrieval.**
   - If setup is authorized for the destination, request [business-memory](../../../business-memory/SKILL.md) `setup` with that root and the supplied domain context. If authorization is missing, request it in Interactive mode or report the blocker in Autonomous mode. Use read-only facilitation with supplied context only when useful, and keep integrated bootstrap pending.
   - On a successful setup `--check`, continue to retrieval in Phase 00. If setup cannot complete, report the concrete gap or validation failure. Leave initiative creation and M00 pending until setup is verified.
4. Request business-memory retrieval by qualified change ID, scope or bounded catalog. Relay role and project mapping questions per its [actor protocol](../../../business-memory/references/INDEX-RULES.md#project-federation). Confirm any local settings changes separately.
5. Select a new, active or archived initiative from the returned summaries. For ambiguous matches, present the candidate IDs, titles, phases and milestones and ask which to resume or whether to start a new change. In Autonomous mode report unresolved ambiguity. Request creation with its scope and domain anchor or authorized reopening through business-memory.
6. On resume apply [conflict routing](../concurrency.md) and retrieve the [semantic revision](../memory-integration.md). Never substitute a working canvas, published PBB or project directory for missing knowledge.
7. Confirm or infer [execution mode](../execution-modes.md), expected deliverable and scope boundaries. Explain that MVP scope may evolve during delivery. Request M00 when state changes and present the active initiative, gaps and next action.

Use the business root for persistent deliverables. Reserve temporary space outside memory only for generated artifacts or authorized publication.
