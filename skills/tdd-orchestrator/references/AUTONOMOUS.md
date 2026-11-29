# Autonomous TDD

## Resolve inputs

Read `${featureId}`, `${domain}`, `${projectPaths}`, and `${tasks}` from runtime context, or from the prompt when invoked standalone. Use the specifications in `docs/specs/${domain}/` as the source of truth for the task. Skip interactive prompts and keep console output minimal.

| Document | Purpose |
|---|---|
| `docs/specs/${domain}/003-*-tactical-design.md` | Ordered dev tasks, aggregates, value objects, domain services, persistence interfaces — **implementation blueprint** |
| `docs/specs/${domain}/004-*-test-scenarios.md` | Pre-specified unit/integration/functional scenarios — **drives RED phase; do not invent test cases** |
| `docs/specs/${domain}/REWORK-LOG.md` | Present only on retry — findings from previous validation to address |

## Retry with a rework log

When `REWORK-LOG.md` exists, extract its findings before other task work and use them when selecting optional feature documents. In RED, after checking published guidance, prioritize regression coverage for every finding. Confirm equivalent coverage or write a failing test for uncovered findings. During implementation, address the architectural questions, vulnerabilities, and open points within the selected task scope.

## Execute the shared workflow

- In Step 1, translate the Given-When-Then scenarios for the selected tasks into executable tests. Keep the original `004` scenario IDs when applying published guidance and respect the intent and boundaries of `003` and `004`.
- In Step 2, implement only the selected tasks in the order and with the dependencies defined by the tactical design.
- If an applicable specification requires a business decision, return the affected behavior to refinement with its task, scenario, and source. Continue independent tasks with established requirements, leave affected tasks incomplete, and apply the existing acceptance and failed-output gates.
- After Step 4, follow the autonomous completion route in the main skill. The autonomous orchestrator handles post-acceptance Dreaming and documentation in its own phases.

## Step 6 — Machine-readable output

Save the structured JSON in `docs/specs/${domain}/TDD-OUTPUT.json`. On retry, regenerate the normal report after final validation.

```json
{
  "featureId": "string",
  "metrics": {
    "totalTests": 0,
    "passed": 0,
    "failed": 0,
    "coverage": 0.00
  },
  "modifiedFiles": [
    "relative/path/to/modified/file1.ts",
    "relative/path/to/modified/file2.py"
  ],
  "reworksCount": 0
}
```

Report the actual counts from the final test run. If work remains incomplete and the report would show zero failed tests, write it only to record an applicable `needs_refinement` decision. Otherwise record the blocker in the session. Keep any affected tasks incomplete and identify their scenarios and missing decisions.

Preserve the project, feature, task, attempt, and session identifiers and available test, decision, and execution locators for independent review. Preserve this evidence for every attempt, including those without a highlighted learning signal. Include an observed signal and consequence when available. Cite the underlying sources so the reviewer can verify the evidence independently.

Preserve caller-required fields. The skill-driven `autonomous-orchestrator` expects `developerHandoff` of at most 500 characters. When the guidance lookup was observed, add the optional [`orientation_use` array](../../project-dreaming/references/CONTRACTS.md#tdd-use). Preserve scenario IDs and project-scoped test or event locators and reference verified execution evidence in the run/trace, including for tests without a guidance decision. Record the session and attempt while that evidence is available, since autonomous review may later remove the transient TDD output. Older reports without these optional details remain usable; missing evidence must not be invented.
