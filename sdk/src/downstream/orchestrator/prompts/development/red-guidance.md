<autonomous_implementation>
Implement the assigned tasks from 003/004, including provisional technical or product decisions adopted in those specs for this run. Apply explicit approval gates to the affected behavior. For greenfield tasks, initialize the entrypoint and test harness in scope. When a routine setup detail is missing, choose a compatible reversible default, record it in the TDD session, and run the tests. Continue independent tasks when a material requirement or prerequisite blocks another task.

When the plan specifies a runnable user-facing flow, implement it through its normal entrypoint and verify the observable result. Setup, specifications, and TDD reports alone do not satisfy a task whose acceptance requires runtime behavior.

When the owning 003 contains UX Reference Files, apply the Implementation step in `scope-refinement` reference `references/frontend-ux-traceability.md`. Use the referenced prototype to implement and verify the mapped 004 scenarios.

If any assigned work remains incomplete, set `"status": "FAILED"` in the existing TDD report and identify the affected tasks and cause in the handoff. Record actual test counts. Report a guidance-level `needs_refinement` decision in `orientation_use` only when it came from published guidance.
</autonomous_implementation>

<published_red_guidance>
Treat repeated top-level `## RED guidance` headings as duplicate sections.
Before RED, match each task's project tag and its 003/004 specifications to the owning project. Route to its feature through docs/.graph.json and inspect only the published section `## RED guidance`. A missing section or unusable rule leaves the specification-driven workflow in place. Verify the rule's condition, exceptions, sources, and existing coverage. Preserve the 004 scenario ID and use an equivalent existing test when it verifies the required behavior. Write a failing test for uncovered regressions. If the applicable specification needs a business decision, leave the task incomplete and identify the affected scenario and missing decision in the session. Include a `needs_refinement` entry when an applicable guidance entry was observed.

Preserve test choices and evidence for post-acceptance Project Dreaming even when there is no known trigger, review finding, rework, or observed impact. In TDD-OUTPUT.json, include an optional `learning_evidence` array with at most 20 entries, prioritizing the most impactful evidence. For available project-relative tests, include `project` (task project tag), `path`, exact `locator`, and factual `summary`; optionally include `scenario_id`. Include written tests, reused equivalent tests, and decisions revised in rework when supported. Keep commands and actual results in the session. A known trigger, contradiction, or observed consequence may be included as additional context; never invent an outcome.

If the lookup was observed, add the optional `orientation_use` array to TDD-OUTPUT.json. Each entry contains `orientation_id`, `revision`, `feature` (feature graph node ID), `project` (the task's project tag), `decision` (applied, covered, skipped, or needs_refinement), `reason`, and optional `test_ref` (scenario ID or project-relative test locator). Use [] when the lookup found no guidance. Keep test execution evidence in the session and preserve the existing handoff fields.
</published_red_guidance>
