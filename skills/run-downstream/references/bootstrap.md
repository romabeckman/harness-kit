# Bootstrap and readiness

## 00.1 Resolve the origin

1. Identify the entry project or Business Memory root through [local-memory](../../local-memory/SKILL.md). Prefer explicit scope paths, verified session context and workspace roots. If starting from code, resolve its pointer or request the memory root. Verify before retrieving. An independent technical scope can proceed without Business Memory. Request only missing inputs. Use the existing actor protocol for optional profile.
2. For a change ID or file, retrieve `memory_graph.py <business-root> --retrieve --change <change-id>` through `business-memory`. Use the packet for project discovery first. Preserve the requested change binding. If lookup fails, use only independently verified project registrations for local setup and retain the lookup blocker for intake.

## 00.2 Validate the workspace

1. Match relevant federation IDs to authorized checkouts and repository evidence. Ask for missing paths or a common authorized directory. Apply [development workspace](development-workspace.md) before writes or delegation. For a new project defer linking until its authorized directory exists. Revalidate and complete the link when it becomes available.
2. For linked projects verify existing pairs with `local-memory` `check` from each project. For a missing or incomplete pair, show the project ID and both roots. During interactive setup ask once about saving unless already decided. With setup authority run [`link` and then `check`](../../local-memory/references/cache.md) before evaluating readiness, even for pending handoffs. Confirm the returned ID, business root and reverse path. In read-only mode or without persistence authority use verified session paths only. Report failed or partial writes and preserve valid pairs. Never infer development authority from setup.

## 00.3 Upstream handoff intake

1. For linked scope apply [handoff eligibility](../../run-upstream/references/handoff-contract.md#consumer-eligibility), including `handoff_stale`, source revision and the authorized local exception. Verify `PBB-Contract: 2` and `ready_for_refinement` for each Selected PBI when the formal route requires a PBB. Read the Lean Inception synthesis, applicable rules and prototype evidence. Import only Selected PBIs. Exclude Deferred PBIs. Keep the origin change ID and PBI IDs in the session evidence. Do not copy or mirror `UPSTREAM CHECKPOINT`.
2. On lookup or eligibility failure report verified links separately from the blocker, affected IDs and evidence. Preserve saved mappings. STOP affected development before technical writes. Offer upstream repair or another eligible change. Switching to independent work requires a separate explicit user decision defining that scope. In autonomous mode return the blocker.
3. On resume, reverify source revision, destination authority, saved route and observed evidence. For an existing motor run, inspect `docs/product/BOOTSTRAP-CONFIG.json` in the validated state root and validate every saved project path before delegation. Stop if the state or saved paths differ from the authorized run. Preserve valid work. If source scope drift affects a PBI, hold the affected work until reconciled. Never infer a reset.
4. Carry the verified target, scope and evidence into Analysis. A handoff target names the authorized consumer. It never selects Direct, Refined or Complete. In particular, a refinement-only handoff cannot authorize implementation.
