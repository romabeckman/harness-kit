# Development workspace

## Allowed execution layouts

Only two entry layouts are permitted for Business Memory-linked `run-downstream` runs:

| Entry layout (CWD) | Status | `stateRoot` | `${projectPaths}` | Required action |
| --- | --- | --- | --- | --- |
| **1. Parent workspace** (`business-memory/` is a direct child alongside app folders) | **Recommended** | Entry workspace root (centralizes `docs/specs/${domain}/` and `docs/product/downstream/`) | Sibling software folders only (e.g., `<workspace>/app`, `<workspace>/game`, `<workspace>/api`) | Never place new application code directly in `<workspace>`. If no target software folder exists (greenfield), propose creating a sibling folder alongside `business-memory/` (derive a suggested name from `project:<id>` when available, else e.g. `app/` or `game/`) and **STOP** for operator confirmation before creating or writing. |
| **2. Inside a software project** | **Permitted only with verified write access to `business-memory` and `.local-memory.toml` owner** | Project root (single-project) or parent workspace (multi-project when authorized) | `[CWD]` (plus authorized sibling roots if multi-project) | Verify both: (1) `.local-memory.toml` points to `business-memory` and the reverse mapping can be written/verified, and (2) the session has write permission on the `business-memory` directory for linked sync. If either write permission is blocked (e.g., sandbox restricted to CWD), **STOP** in `00 Preparation` and offer one option per line: **A.** reopen `run-downstream` at the parent workspace *(Recommended)*; **B.** grant write access to `business-memory` and the `.local-memory.toml` owner; **C.** continue explicitly as local-only (no Business Memory / sync `pending`). |
| **Inside `business-memory/` (or any descendant)** | **PROHIBITED** | Blocked | Blocked | **STOP** and instruct the operator to run from Layout 1 (parent workspace) or Layout 2 (software project with write access to `business-memory`). |

**Single-root repository exception (Layout 2B):** Using the parent directory of a direct-child `business-memory/` as a `projectPath` (`path = "."`) is permitted **ONLY** when that root is already an existing software repository (existing source/manifest or linked `[projects."..."].path = "."`) and explicitly confirmed by the operator. Pass `--allow-workspace-root-as-project` to `workspace.py` only in that confirmed case.

## Resolution and validation

1. Identify the upstream `business-repository` from explicit input, the handoff, or the owning root of the supplied `change` file. The upstream working repository and the business repository have separate roles. The workspace validator also detects business memory by `.digest.md` and `00-project-status/overview.md` at a target, any ancestor, or a direct child of a proposed `projectPath`. A technical `docs/.digest.md` alone does not identify business memory.
2. Resolve the proposed state root before inspecting its backlog. Use the operator-designated state root, or default to the entry workspace root where the user is executing (including a parent directory above all project repositories — generating `docs/specs/${domain}/` there so multi-project specs stay centralized, provided it is not business memory or inside it). If the proposed root is business memory, skip backlog inspection there and report the blocked destination. Resolve all `${projectPaths}` from explicit operator input, an authorized handoff that names the destinations, or saved configuration for the same approved run on resume. Treat `.local-memory.toml`, the current directory, and an upstream artifact location as candidates only. Resolve legacy relative paths from the owning state root.
3. Before creating directories, resetting `docs/product/`, bootstrapping, resuming, or delegating, validate the proposed roots. Pass absolute paths and repeat `--project-path` for each target. Include `--business-root` when known. Add `--allow-workspace-root-as-project` **only** for a confirmed existing single-root repository (Layout 2B).

   ```text
   python "<skill-dir>/scripts/workspace.py" --state-root "<state-root>" --project-path "<project-path>" --business-root "<business-root>"
   ```

   **REQUIRED before every write or delegated write batch:** Validate every planned write destination (files, created directories, `docs/` artifacts, and build/codegen output paths) by passing repeatable `--target-path "<write-target>"` arguments to `workspace.py` (which performs fast $O(\text{depth})$ ancestor and target resolution without rescanning large dependency trees). Re-run `--target-path` before writing to any new destination not covered by the validated batch.

   ```text
   python "<skill-dir>/scripts/workspace.py" --state-root "<state-root>" --project-path "<project-path>" --business-root "<business-root>" --target-path "<write-target-1>" --target-path "<write-target-2>"
   ```

4. On exit `0`, use the returned `stateRoot` and `projectPaths` for all downstream state and agent work. Require explicit operator authorization covering each destination. Resolve missing paths or authority during bootstrap. On validation failure, show the rejected path and reason, suggest a sibling software directory alongside `business-memory/`, and halt work on affected destinations. Never create, move, or reset a directory to recover from rejection. Preserve existing state on resume.

**ALWAYS** treat the business-memory root and its descendants as read-only inputs to `run-downstream`. The restriction applies even with explicit approval to implement the change, when resuming without Bootstrap, and when a filesystem alias resolves into the protected tree. Pass this boundary **and the mandatory `workspace.py --target-path` pre-write check** (with validated `stateRoot`, `projectPaths`, and `businessRoot`) to every technical executor (`tdd-orchestrator`, `developer-*`, `scope-refinement`, `project-memory`). Only `business-memory` may write to Business Memory — automatically under [linked memory sync](phase-records.md#linked-memory-sync) for verified active changes, and under separate explicit authority for [strategic architecture](phase-records.md#strategic-architecture) or other durable `01`–`05` consolidation. The parent directory is an entry workspace. Run software work from the specific authorized project roots.
