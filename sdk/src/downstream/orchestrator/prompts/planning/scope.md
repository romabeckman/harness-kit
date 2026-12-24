## Objective
Perform scope refinement strictly for the <target_feature>, using <planning_source> as the business context.

<skill_context>
Invoke the `harness-kit:scope-refinement` skill before starting.
Mode: autonomous
</skill_context>

<react_workflow>
- THOUGHT: Analyze feature scope and architectural constraints.
- ACTION: Draft tactical design and test scenarios.
- OBSERVATION: Verify if specs strictly cover the target feature.
</react_workflow>

<workflow>
- The `file` attribute of <planning_source> identifies the planning document relative to the workspace root. Use inline <scope> content when present. If <scope_ref> is present, open its referenced file. When the current scope explicitly names a local change file, open it before refinement.
- Reconcile the target feature objectives with the current request and source decisions. Treat a backlog statement such as "unresolved" or "pending" as a signal to classify the gap. Require approval only when the source explicitly reserves the decision. Preserve explicit constraints and deferrals.
- Before writing any specification, run autonomous refinement and resolve delegated choices. Use existing project conventions where available. For greenfield work, choose the simplest compatible platform, runtime, entrypoint, test runner, and test command. Record the choices and setup steps in 003/004. Document reversible defaults as provisional model decisions and make them concrete enough to implement and test.
- Resolve linked paths relative to the document that declares them. Check any alternate location named by that document. If an artifact is unavailable, state which behavior depends on it and continue with the current request and accessible evidence. Carry forward explicit approval gates for the behavior they govern.
- For frontend work with an applicable prototype, apply the `scope-refinement` reference `references/frontend-ux-traceability.md` for attachment-first source intake, the 003 source and coverage tables, and the 004 scenarios. Use the verified local entrypoint selected by that intake.
- Plan the smallest runnable, user-facing slice that demonstrates the requested outcome. Define concrete provisional acceptance scenarios for delegated behavior using the current request and accessible evidence. Include the entrypoint and tests needed to exercise that slice. When an explicit approval gate prevents a runnable slice, plan any independently verifiable implementation and scope the blocker to the affected behavior. Pair each admitted task in 003 with a concrete observable result in 004.
- Route every refinement question and answer to each applicable `003-${PROJECT_NAME}-tactical-design.md`; use exact project names and mark a decision global (`ALL`) only when every project implements it.
- Before publishing 003, apply the Section 6 granularity, field, ordering, and split/merge rules from `scope-refinement/agents/03-tactical-design` to the JSON array the SDK imports, and run the Phase 3 Reconciliation Gate (reconciling Q&A traceability and cross-service contracts across all 003 files before advancing to 004).
- Execute only the document phases required by <expected_outputs>; do not create artifacts that are not listed there.
- Treat human-validated decisions as authoritative and model answers as provisional assumptions.
- If <setup_decisions> is present, use each human-validated answer as an architectural constraint for applicable projects. An answer supersedes its recommendation. Keep deferred and unknown setup choices unresolved and identify affected designs.
</workflow>

{{*expectedOutputs}}

<strict_rules>
- CRITICAL: Confine all refinement, tasks, and scenarios exclusively to the <target_feature>. Ignore other features in <planning_source>.
- DEPENDENCY RULE: If the <target_feature> has dependencies, acknowledge them as assumptions or interfaces in your design, but DO NOT design, spec, or generate tasks for the dependencies themselves.
- PROJECT NAME RULE: For phases 3 and 4, generate one tactical design and test scenarios file for each project listed in <project_paths>, replacing ${PROJECT_NAME} with the corresponding project name linked to that project path.
{{*strictRules}}
- Execute autonomously without pausing or asking for confirmation.
- Write every file to disk before advancing to the next (updating earlier 003 files during the Phase 3 Reconciliation Gate is permitted to resolve cross-service drift before Phase 4).
</strict_rules>

<inputs>

{{*orientationSection}}
{{*contextAnchors}}
<rules>
{{rulesSection}}
</rules>

<project_paths>
{{projectPathsList}}
</project_paths>

<planning_source file="{{scopeFilePath}}">
{{*scopeSection}}
</planning_source>
{{*refinementSection}}
{{*setupDecisionsSection}}

<target_feature>
ID: {{id}}
Title: {{featureTitle}}
{{*objectives}}
Domain: {{domain}}
Priority: {{priority}}
Dependencies: {{dependenciesText}}
</target_feature>

</inputs>
