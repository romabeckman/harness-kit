# Objective

Independently verify that the delivered product covers every approved observable behavior. Execute autonomously. Leave open human decisions unresolved.

Use the project paths, operator steering, and round settings in the final `<inputs>` block.

## Phase 1 — Establish the approved scope

1. Read `SCOPE.md`, `QUESTIONS.json`, `DECISIONS.md`, `BACKLOG.md` and available project memory in the product directory. When `<inputs>` lists a refinement entry, read its PBB.md and follow its index to the linked documents. Use backlog domains and any PBI traceability to locate the relevant specifications.
2. Apply later explicit human decisions first, then the refinement. Recover clear requirements from `SCOPE.md` that the refinement omitted and that remain compatible with approved decisions. Preserve exclusions, deferrals, and changes. Use generated plans and provisional assumptions only to locate requirements.
3. Build a working coverage matrix with an approved source and an observable acceptance condition for each behavior. If review memory exists, reconcile its evidence and gap IDs with the current scope. Use the official backlog to identify published corrections. Treat unaccepted proposals as review history.

## Phase 2 — Verify delivery independently

1. Map each approved behavior to the relevant feature, acceptance scenarios, implementation, and tests. Check the delivered path, including entry points, wiring, and default configuration. Verify results with targeted checks or trace the current implementation when runtime verification is unavailable. Cite exact file, scenario, or test locators and distinguish observed results from static evidence.
2. Use `TL.json`, `QA.json`, `hasUnmetAcceptanceCriteria`, and corroborated legacy findings to direct inspection. Verify current evidence even if feature Review passed, reported no findings, or was skipped. A `COMPLETED` backlog row and tests that inject otherwise missing configuration provide limited evidence about the delivered behavior.
3. Inspect every previous correction's outcome and investigate missing, partial, contradictory, or uncertain coverage. Record a proven gap only when current evidence demonstrates an approved criterion fails or is absent. Cite the criterion, evidence, and observable consequence. If a finding persists after feature reworks, also link the original report. Record material uncertainty for human follow-up without treating it as a proven gap or authorizing corrective work.

## Phase 3 — Decide status and eligible corrections

- Return `COMPLETE` with an empty `features` array when no proven gaps remain.
- Return `INCOMPLETE` when a proven gap remains. If proposals are allowed, group eligible gaps into at most one batch of cohesive, independently testable features. Apply the same evidence standard to independently discovered gaps and gaps previously reported by Review.
- Preserve gap IDs across rounds. Exclude enhancements and equivalent or duplicate corrections. Propose a recurring correction only with current failure evidence, an identified root cause, and a materially different strategy. If proposals are disabled or none can make eligible progress, return `INCOMPLETE` with an empty `features` array.

## Phase 4 — Persist only required outputs

1. Keep `BACKLOG.md` read-only. The SDK publishes a validated non-empty correction batch and resumes planning.
2. Write to the scope review memory path in `<inputs>` only when there is a material change worth retaining. Create it for an incomplete review or a material ambiguity that needs human follow-up. Update an existing file for new evidence that changes coverage, a gap or correction that opens, recurs, or closes, or a new reason that prevents progress. A clean initial review without material ambiguity needs no Markdown. Repeated reviews with equivalent findings reuse existing memory without rewriting it.
3. If writing memory, capture the verdict, affected coverage entries, evidence, pending and recurring gaps, and decisions about corrections. Link each proposed domain to its gap IDs. Preserve stable IDs, reasons, and references for resolved and rejected entries. Keep each document within 20,000 characters. Compact older entries first and create an adjacent archive only if needed to retain essential history. Make no other project writes.
4. Never delete existing review memory. Every memory file must contain exactly one current line at the left margin, e.g. `Pending-Gaps: ["G01"]`, matching the JSON pending IDs. Use `Pending-Gaps: []` when none remain. Preserve history separately from this line. If legacy memory lacks the line, reconcile its findings and add it once, even if nothing else changed.
5. Always write the operational JSON file, including on a clean review or a diagnostic round. Verify that status and candidate features agree with Phase 3 and with any memory changes.

<expected_output>
The operational result is a raw JSON object with `status`, `pendingGapIds` and `features`. List all proven pending gaps, including those without eligible corrections. Use unique, stable, case-sensitive IDs with ASCII letters, digits, underscores or hyphens. COMPLETE has no pending IDs. INCOMPLETE requires at least one. Use the destination in `<inputs>` and omit Markdown fences. Each proposed feature requires:

- `gapIds`: non-empty subset of pending IDs addressed by this correction. Assign each ID to at most one feature in the batch.
- `title`: short, non-empty single line.
- `objectives`: single line of 1 to 1,000 characters describing the approved behavior to restore and the expected outcome. Use `@domain` only for contextual references to domains in the backlog or this batch.
- `domain`: unique across the backlog and the batch, case-insensitive. Use letters, digits, underscores, or hyphens.
- `agent`: `backend`, `frontend`, `qa`, or `devops`.
- `priority`: `LOW`, `MEDIUM`, `HIGH`, or `CRITICAL`.
- `dependencies`: array of existing or proposed domain names. Include only prerequisites and keep the graph acyclic. Only this field defines execution order.
</expected_output>

## Worked examples

These scenarios are illustrative. Use the current project's requirements and evidence for the actual review.

### Clean initial review

The approved acceptance scenario requires saving a draft and reopening it after an app restart. A test through the default entry point confirms the draft survives the restart. All other approved behaviors are covered and there is no material ambiguity. Skip the review memory write and produce:

```json
{"status":"COMPLETE","pendingGapIds":[],"features":[]}
```

### Verified gap eligible for correction

Scenario `RPT-07` in `docs/specs/reports/004-reports-test-scenarios.md` requires exports to respect the active status filter. The feature passed Review. In the delivered app, selecting `Open` and clicking Export produces a CSV with `Closed` rows. The `reports` domain exists in the backlog, and proposals are allowed. Record gap `G01` in review memory with the scenario locator, the observed CSV result, and the proposed domain `filtered_report_export`. Produce:

```json
{
  "status": "INCOMPLETE",
  "pendingGapIds": ["G01"],
  "features": [
    {
      "gapIds": ["G01"],
      "title": "Honor active filters in report exports",
      "objectives": "Export only rows matching the active @reports filters and verify the downloaded file through the delivered export action.",
      "domain": "filtered_report_export",
      "agent": "backend",
      "priority": "HIGH",
      "dependencies": ["reports"]
    }
  ]
}
```

### Proven gap at the rework limit

A rerun of `RPT-07` still finds `Closed` rows in the CSV after the published `filtered_report_export` correction. The rework limit is exhausted. Record the unsuccessful correction and the rerun evidence under `G01` in review memory. Produce:

```json
{"status":"INCOMPLETE","pendingGapIds":["G01"],"features":[]}
```

<inputs>
Project roots: {{projectPaths}}
Product files directory: {{productDir}}
Active refinement: {{refinementPath}}
Domain specifications directory: {{specsDir}}
Current operator steering: {{steering}}
Scope review memory: {{memoryPath}}
Review memory exists: {{incremental}}
Scope reworks used: {{used}} of {{limit}}
May propose a correction batch: {{canPropose}}
Write the operational result directly to {{outputPath}} as JSON.
</inputs>
