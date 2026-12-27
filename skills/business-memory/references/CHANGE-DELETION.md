# Change deletion

1. Resolve the authorized Business Memory root and exact `change:<id>`. Require explicit permanent removal. Route archival through the existing lifecycle.
2. Run `python scripts/change_lifecycle.py plan-delete <root> change:<id>`. On `BLOCKED`, report the dependency or invalid input. Review the removal paths and preserve files outside status.
3. Run `python scripts/change_lifecycle.py delete <root> change:<id> --expect <fingerprint>`. On `RETRY`, refresh the plan and resolve any change in the authorized scope.
4. Report removed paths, surviving references and stale external indexes from the JSON result. Run global index maintenance only under separate authorization.
5. On an interrupted deletion, use `python scripts/change_lifecycle.py recover <root> change:<id>` for that exact operation. Resolve recovery before retrying deletion.

The status journal blocks ordinary graph compilation until recovery. Recovery verifies the owner, allowed destinations and file images before restoring data. If a destination changed after interruption, preserve it and escalate the conflict. If deletion committed and the result contains `cleanup_pending`, rerun recovery to finish cleanup. The publication lock coordinates Business Memory writers. Close other writers before deleting because path validation cannot prevent every concurrent filesystem substitution.
