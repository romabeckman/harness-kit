# Harness Kit SDK changelog

## 0.12.0

### Independent scope review

- Added `SCOPE_REVIEW` after `MEMORY` and before deployment in all run modes. Scope review evaluates delivered behavior against the approved product scope, even if feature Review passed without findings or was skipped. It uses Review reports as evidence and checks their findings against the current implementation.
- Proven gaps can produce supplemental features. The SDK validates the batch, appends it to `BACKLOG.md`, and returns to `PLANNING` without running Bootstrap again. It proceeds to deployment when coverage is complete and halts before deployment when proven gaps remain without an eligible correction.
- Scope review records its coverage, evidence, and prior corrections in `docs/product/SCOPE_REVIEW.md`. The initial and incremental reviewers share a session within a run and use the effective Bootstrap model and effort settings.
- Added `--scope-review-reworks <n>` and the SDK option `OrchestratorConfig.scopeReviewReworks`. The limit defaults to the feature rework limit for a new run, normally 2. Each published batch consumes one separate scope rework. A limit of 0 runs diagnostics only. When an incomplete run exhausts the limit, resume with a higher total limit to make more reworks available.

### Backlog and planning

- Bootstrap now checks that each approved, observable behavior maps to a planned feature and records coverage and unresolved decisions alongside the backlog.
- Added the optional `Objectives` column to `BACKLOG.md`. Supplemental features require objectives of up to 1,000 characters. Planning uses them in tactical design, test scenarios, and task recovery. Existing backlogs without the column remain readable.
- The SDK validates supplemental features from a temporary JSON file before publishing them. It assigns sequential IDs and resolves formal dependencies from domain names, including dependencies within the same batch. References in objectives use `@domain` for context. Publication guards against concurrent backlog edits, and resume recognizes a batch already published before an interruption.

### Feature review

- Added `hasUnmetAcceptanceCriteria` to Tech Lead and Adversarial QA reports. Either reviewer can trigger feature rework by supplying evidence that a mandatory acceptance criterion fails, even when both scores meet their thresholds. The review weights, score thresholds, and existing rework limits are unchanged. Older reports can omit the field.

### Fixes and compatibility

- Scope review accepts UTF-8 JSON files that begin with a byte order mark (BOM), including files written by some Windows tools.
- Resuming an older run saved at `DEPLOY` without scope review state now runs `SCOPE_REVIEW` before deployment. The `--skip-validation` and `--skip-memory` flags still allow scope review to run.
- HTTP job progress can report `SCOPE_REVIEW`. Jobs that stop in that phase report `SCOPE_REVIEW_PENDING` and retain the worktree for follow-up. Updated the OpenAPI description and server documentation.
- Custom implementations of `IFileStateManager` need the new `readBacklogMarkdown` and `publishScopeReviewBacklog` methods.

### Documentation and tests

- Updated the SDK README and workflow banner to show the scope review phase, its possible outcomes, and the rework and resume options.
- Added regression coverage for supplemental batch validation, recovery after interruption, legacy backlog parsing, BOM handling, diagnostic rounds, and unmet acceptance criteria reported by either reviewer.
