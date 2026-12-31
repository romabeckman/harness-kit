# Bootstrap and readiness

## 00.1 Resolve the origin

1. Identify the entry project or Business Memory root through [local-memory](../../local-memory/SKILL.md). Prefer explicit scope paths, verified session context and workspace roots. If starting from code, resolve its pointer or request the memory root. Verify before retrieving. An independent technical scope can proceed without Business Memory. Request only missing inputs. Use the existing actor protocol for optional profile.
2. **No `change:<id>` supplied (bare invocation or text/scope only):**
   - **Bare invocation (no scope and no `change:<id>`):** ask once with one option per line:
     - **A.** Start product discovery in `run-upstream` *(Recommended for new scopes — executes `run-upstream` directly on acceptance)*
     - **B.** Resume or intake a verified `change:<id>`
     - **C.** Continue in `run-downstream` with an explicit scope
   - **Text/scope supplied without `change:<id>`** *(skip only if already confirmed for this slice or resuming a saved scope-only record)*: present one choice (one option per line) and STOP until answered:
     - **A. Follow `run-upstream` *(Recommended)*** — on acceptance, execute `run-upstream` directly with the supplied scope (`run-upstream` handles automatic Business Memory setup and creates `change:<id>`).
     - **B. Continue directly in `run-downstream` (without `change:<id>`)** — in a writable session, if `local_memory.py check` reports no Business Memory (`MISSING`), automatically run `business-memory` `setup` (`setup_memory.py` in an authorized Business Memory directory outside the software repo, asking only for the path if unresolved; skip only if the operator explicitly opts for local-only) and `local-memory link`; then resolve or anchor the target `<scope>` under `02-processes/<scope>/` via `business-memory`, proceed to `00.2`, and apply [linked memory sync](phase-records.md#linked-memory-sync) (process-scoped mode).
3. For a change ID or file, retrieve `memory_graph.py <business-root> --retrieve --change <change-id>` through `business-memory`. Use the packet for project discovery first. Preserve the requested change binding. In a writable session for a verified active change, resolving the change activates [linked memory sync](phase-records.md#linked-memory-sync) via `business-memory` without asking again (unless the operator declines). If lookup fails, use only independently verified project registrations for local setup and retain the lookup blocker for intake.

## 00.2 Validate the workspace

1. Verify the entry layout and write permissions per [development workspace](development-workspace.md) before technical work or writes. Match relevant federation IDs to authorized checkouts and repository evidence. For a greenfield project in a parent workspace containing `business-memory/`, recommend creating a sibling software directory alongside `business-memory/` and **STOP** for operator confirmation; defer `local-memory link` until the authorized directory exists, then revalidate and complete the link. When running inside a project directory for Business Memory-linked work, verify write access to both the `business-memory` directory and the `.local-memory.toml` cache owner before continuing (**STOP** if blocked and recommend running from the parent workspace or granting memory write access).
2. For linked projects verify existing pairs with `local-memory` `check` from each project. For a missing or incomplete pair, show the project ID and both roots. During interactive setup ask once about saving unless already decided. With setup authority run [`link` and then `check`](../../local-memory/references/cache.md) before evaluating readiness, even for pending handoffs. Confirm the returned ID, business root and reverse path. For Business Memory-linked runs, if a linked `project:<id>` has no canonical record in `00-project-status/projects/` yet, ask once for authorization to register it via `business-memory` (`consolidate`) and add it to `change.projects` (so Project Federation stays connected and avoids `UNREGISTERED_LOCAL_PROJECT`). In read-only mode or without persistence authority use verified session paths only. Report failed or partial writes and preserve valid pairs. Never infer development authority from setup.
3. For each authorized software repository in `${projectPaths}` with `.git` (read-only inspection — **never** on the Business Memory tree), check the current branch and working tree status.
   - If already on a dedicated branch for this work (e.g., on `resume`), reuse it and note its name.
   - If on a protected branch (`main`, `master`, `develop`), **suggest creating a dedicated branch** (e.g., `feat/<change-or-slice-id>`, `fix/<slice-id>`, `chore/<slice-id>`) and ask the operator before switching or creating anything.
   - If the working tree has unrelated uncommitted changes, report them and ask how to proceed (never discard or overwrite user changes).
   - Commit and push are out of scope for `run-downstream`; handle publication separately when ready.

## 00.3 Upstream handoff intake

1. For linked scope apply [handoff eligibility](../../run-upstream/references/handoff-contract.md#consumer-eligibility), including `handoff_stale`, source revision and the authorized local exception. Verify `PBB-Contract: 2` and `ready_for_refinement` for each Selected PBI when the formal route requires a PBB. Read the Lean Inception synthesis, applicable rules and prototype evidence. Import only Selected PBIs. Exclude Deferred PBIs. Keep the origin change ID and PBI IDs in the session evidence. Do not copy or mirror `UPSTREAM CHECKPOINT`.
2. On lookup or eligibility failure, hold affected development before technical writes. Report the blocker, affected IDs, evidence and verified links. Preserve saved mappings. When `handoff.py` reports `local_exception_eligible: true` (`handoff_stale: false`) and decision verification passes, accept the authorized `local_only` handoff directly without routing to [Incomplete upstream decision](#incomplete-upstream-decision) or asking to complete `M09` without VCS. Route to [Incomplete upstream decision](#incomplete-upstream-decision) only when real eligibility blockers remain (e.g., `handoff_stale: true`, missing authorization, unready PBIs, or failed decision verification). For other failures, report the required repair or offer another eligible change.
3. On resume, recover the [phase record](phase-records.md#resume) and reverify source revision, destination authority, any recorded acceptance of gaps and risks, saved path (`Refined` or `Direct`) and observed evidence. Downstream consolidations (`04-architecture/`, `03-product/testing/`) and `## DOWNSTREAM PHASE SUMMARY` updates do not invalidate the upstream handoff or trigger [Incomplete upstream decision](#incomplete-upstream-decision). Stop if the state or saved paths differ from the authorized run. Preserve valid work. If source scope drift affects a PBI, hold the affected work until reconciled. Never infer a reset.
4. Carry the verified target, scope and evidence into Analysis. A handoff target names the authorized consumer. It never selects Refined or Direct. In particular, a refinement-only handoff cannot authorize implementation.

### Incomplete upstream decision

For a verified upstream origin with an incomplete handoff, identify the missing evidence or decisions and explain the concrete risks for the requested scope. Identify any mandatory prerequisites or explicit scope restrictions that still block work. For analysis only, report these findings and end without seeking development authority.

| Operator decision | Action |
|---|---|
| Accept the stated risks and authorize development of an explicit scope | Record the decision, scope, gaps, accepted risks, source `change-id` and available revision in the authorized technical record or session. Preserve verified upstream artifacts as evidence. Proceed to Analysis as independent scope with links to its origin. Preserve the upstream checkpoint and retain delivery evidence in the downstream record. |
| Return to upstream | End downstream preparation, show the explicit `run-upstream` invocation with the verified `change-id` and outstanding items, and **STOP**. Do NOT execute `run-upstream` inside the same downstream turn or mix downstream write restrictions into an upstream session. |

Ask for one choice and STOP while the decision is pending. Reuse a recorded decision only while the scope, evidence and accepted risks still apply. General development requests cannot supply this decision. Acceptance covers residual risks only. Resolve mandatory prerequisites before dispatch and enforce existing scope restrictions, path selection and executor gates.

### Blocker recovery routing

Preserve all verified work on any blocker (never infer a reset). Route recovery by owner:
- **Workspace destination / local link issues:** point to a software root outside Business Memory and revalidate with `workspace.py` / `local-memory` (`link` + `check`).
- **Handoff / business scope gaps:** resolve in `run-upstream` (`change:<id>`) or apply [Incomplete upstream decision](#incomplete-upstream-decision).
- **Index, fingerprint, archived change, or attachment errors (`memory` block in attachment):** resolve through `business-memory` (reload/reconcile, explicitly reopen archived changes, or remove invalid `memory` blocks from `pbb/` / `architecture/` / `testing/`).
