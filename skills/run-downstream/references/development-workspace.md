# Development workspace

1. Identify the upstream `business-repository` from explicit input, the handoff, or the owning root of the supplied `change` file. The upstream working repository and the business repository have separate roles. The workspace validator also detects business memory by `.digest.md` and `00-project-status/overview.md` at a target or any ancestor. A technical `docs/.digest.md` alone does not identify business memory.
2. Resolve the proposed state root before inspecting its backlog. Use the operator-designated state root or an authorized software project as the state owner. If the proposed root is business memory, skip backlog inspection there and report the blocked destination. Resolve all `${projectPaths}` from explicit operator input, an authorized handoff that names the destinations, or saved configuration for the same approved run on resume. Treat `.local-memory.toml`, the current directory, and an upstream artifact location as candidates only. Resolve legacy relative paths from the owning state root.
3. Before creating directories, resetting `docs/product/`, bootstrapping, resuming, or delegating, validate the proposed roots. Pass absolute paths and repeat `--project-path` for each target. Include `--business-root` when known.

   ```text
   python "<skill-dir>/scripts/workspace.py" --state-root "<state-root>" --project-path "<project-path>" --business-root "<business-root>"
   ```

4. On exit `0`, use the returned `stateRoot` and `projectPaths` for all downstream state and agent work. Require explicit operator authorization covering each destination. If a path or authorization is missing, ask in Step 0. On validation failure, show the rejected path and reason, suggest the parent of the memory repository as the workspace and a sibling directory for software, and HALT until the operator supplies and authorizes valid destinations. Never create, move, or reset a directory to recover from rejection. On resume, keep existing state intact when its location or saved targets are rejected.

**ALWAYS** treat the business-memory root and its descendants as read-only inputs to `run-downstream`. The restriction applies even with explicit approval to implement the change, when resuming without Bootstrap, and when a filesystem alias resolves into the protected tree. Pass this boundary to every delegated agent. The parent directory is an entry workspace. Run software work from the specific authorized project roots.
