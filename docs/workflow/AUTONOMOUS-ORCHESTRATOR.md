# 🤖 Autonomous Orchestrator Workflow

`autonomous-orchestrator` is the skill-driven sovereign loop. It manages product state and delegates every technical task to specialist agents. It does not write application code or tests itself.

This guide describes the plugin skill used in an AI coding tool. The `hrns run` CLI has its own execution modes and deployment flags; see its [Daily Use Playbook](../../sdk/docs/PLAYBOOK-DAILY-USE.md) for those controls.

## Invoke

```text
/harness-kit:autonomous-orchestrator
```

Include the desired outcome, acceptance criteria, project paths, and restrictions with the invocation. For example:

```text
Project: ./store
Scope: guests can add and remove cart items, with totals updated after each action.
Acceptance: removing the last item shows an empty-cart message; regression tests pass.
Restrictions: preserve the checkout API; do not commit, push, or deploy.
```

## Initial input gate

> [!TIP]
> The autonomous backlog loop is optional for developers. For clear, bounded work, invoke `tdd-orchestrator` directly with project memory. When business and technical refinement are needed, use `pbb-design` first, then `scope-refinement`, as described in the [Daily Use Playbook](PLAYBOOK-DAILY-USE.md#flow-2-business-and-technical-refinement-optional).

When using the `cto` agent for a product idea or underspecified feature, it invokes `pbb-design` before delivery. The CTO can reuse a traceable backlog and starts delivery when requested. The handoff carries the canonical business backlog with its evidence and decision history. To use PBB with a direct `autonomous-orchestrator` invocation, supply that backlog as scope.

The skill collects required input at its initial gate and Bootstrap:

1. Choose `resume` or `reset`.
2. For `reset`, provide the project scope or product requirements document (PRD) if it was not already supplied.
3. Provide project paths if they are not known.

After required bootstrap input exists, the orchestrator continues without phase-by-phase questions. It stops when the backlog finishes, a critical blocker prevents progress, or the human interrupts execution.

`reset` discards files under `docs/product/`. Review that scope before confirming reset.

## Delegation map

| Work | Skill | Agent |
| --- | --- | --- |
| Business design before delivery, when routed through CTO | `pbb-design` | `cto` invokes the skill |
| Domain planning | `scope-refinement` | `software-architect` |
| Backend implementation | `tdd-orchestrator` | `developer-backend` |
| Frontend implementation | `tdd-orchestrator` | `developer-frontend` |
| Test-focused implementation | `tdd-orchestrator` | `developer-qa` |
| Infrastructure implementation | `tdd-orchestrator` | `developer-devops` |
| Unexpected test failure diagnosis | investigation workflow | `developer-debugging` |
| Systemic technical review | `the-grumpy-tech-lead` | `harness-tech-lead` |
| Adversarial validation | `adversarial-qa` | `harness-qa` |
| Post-acceptance episode review | `project-dreaming` | `software-architect` |
| Final project memory | `project-memory` | `software-architect` |

The backlog `Agent` column selects the implementation specialist. `developer-debugging` is diagnostic only.

## State flow

```mermaid
flowchart TD
    A[BOOTSTRAP] --> B[PHASE A: PLANNING]
    B --> C[PHASE B: DEVELOPMENT]
    C --> D[PHASE C: REVIEW]
    D -- RETRY --> C
    D -- PASS / FAIL / BLOCK --> E[PHASE D: STATE CHECK]
    E -- Executable feature remains --> B
    E -- No executable feature remains --> F[PHASE E: MEMORY]
    F --> G{Deployment authorized?}
    G -- Yes --> H[DEPLOY]
    G -- No --> I[HALTED]
    H --> I
```

The skill also mentions an optional `REFINEMENT` handler after BOOTSTRAP when enabled and `REFINEMENT.md` is absent. Its current prompt and configuration template do not define the enabling option or handler contract. Do not assume this step invokes PBB or replaces Phase A; supply business refinement explicitly before delivery when needed.

## Phase responsibilities

### BOOTSTRAP

- Create product files from `skills/autonomous-orchestrator/models/` when missing.
- Persist project paths, scope, `currentPhase`, `activeFeatureId`, and cycle count.
- Build cohesive, independently testable features.
- For `PBB-Contract: 2`, record feature-to-PBI mappings and the source path in `DECISIONS.md`. Preserve inline source in `docs/product/PBB.md` for resume. Keep commercial order and operational dependencies visible, and log PBIs waiting on a material business decision.
- Load `scoreThresholdTL` and `scoreThresholdAdv` (default `0.70`) and `completionCriteria.maxReworks` (default `2`) from `BOOTSTRAP-CONFIG.json`.
- Preserve supplied phase-scoped `steeringRules`. Keep feature scores and rework counts in `BACKLOG.md`; `DEVELOPMENT-STATE.md` tracks task-level progress.

### PHASE A: PLANNING

- Mark the feature `IN_PROGRESS`.
- Delegate `scope-refinement` to `software-architect`.
- For mapped features, pass the selected PBIs, evidence, and applicable decisions. Refine independent supported outcomes and carry any material clarifications with their PBI and question IDs.
- Require `004-*-test-scenarios.md`.
- Extract ordered task JSON from `003-*-tactical-design.md` into `DEVELOPMENT-STATE.md`.

This planning contract still applies inside the autonomous loop even though refinement is optional for direct interactive TDD. Invalid task JSON is logged and prevents that feature's planning from advancing.

### PHASE B: DEVELOPMENT

- Mark all pending feature tasks `IN_PROGRESS`.
- Delegate all pending tasks together through `tdd-orchestrator`.
- In the SDK, Development must generate `TDD-OUTPUT.json`. The SDK records handoff problems in `DECISIONS.md` and sends the attempt to Review with the available evidence. A matching, verified report can complete tasks during Development. Otherwise Review determines their outcome.
- Route unexpected test failures through `developer-debugging` before a fix attempt.

### PHASE C: REVIEW

- Run `the-grumpy-tech-lead` and `adversarial-qa` in parallel.
- Read `TL.json` and `QA.json` scores in the `[0.00, 1.00]` range.
- Compare scores with `scoreThresholdTL` and `scoreThresholdAdv`.
- Treat demonstrated HIGH/CRITICAL vulnerabilities and crashes as gate failures regardless of score.

The SDK reviews incomplete attempts as well as completed ones. Reviewers receive matching test and file facts or a notice that the development report is unavailable. They independently verify the work and their verdict determines acceptance or rework. Review reports live under `docs/specs/{domain}/`. If those files are unavailable or corrupt, the SDK attempts JSON extraction from reviewer output.

Verdicts:

- `PASS`: thresholds met; no HIGH/CRITICAL vulnerability; no crash; valid completed TDD output. Persist `COMPLETED`.
- `RETRY`: gate failed while rework budget remains. Write `REWORK-LOG.md`, reset tasks, return to development.
- `BLOCK`: budget exhausted with crash or unresolved HIGH/CRITICAL vulnerability. Persist `BLOCKED`.
- `FAIL`: budget exhausted without crash or unresolved HIGH/CRITICAL vulnerability. Persist `FAILED`.

The `PASS` requirements above describe the plugin workflow. In SDK runs, the review gate decides from reviewer scores, HIGH/CRITICAL vulnerability findings, and crashes; a missing or invalid `TDD-OUTPUT.json` is reported to reviewers but is not a separate acceptance gate. Reviewers independently verify the available work and evidence.

After `PASS`, delegate `project-dreaming` once per owning project and feature, including first-pass deliveries. Supply the accepted episode, related attempts, and available project-scoped evidence locators. Verify its analysis receipt; log incomplete analysis for retry without changing the acceptance decision. Evaluate candidates through a separate explicit Dream Evaluator invocation. Phase E can still consume existing validated handoffs.

SDK runners can opt in to evaluation of newly created hypotheses with `--auto-evaluate-dreaming`. The project operator handles release triage and can refer an existing hypothesis by project and ID.

`RETRY`, `PASS`, `BLOCK`, and `FAIL` are gate verdicts. Persisted feature statuses are `NOT_STARTED`, `IN_PROGRESS`, `COMPLETED`, `BLOCKED`, and `FAILED`.

### PHASE D: STATE CHECK

- Validate terminal statuses, scores, and rework counts.
- Cascade `BLOCKED` to dependent features.
- Do not cascade `FAILED`.
- Select the next executable feature or continue to memory.

A blocked feature may leave independent work executable. `HALTED` means the loop stopped, not that every feature succeeded. Report completed, failed, blocked, and remaining work separately. Any inconsistent state or unresolved gate condition must remain explicit.

### PHASE E: MEMORY

- Delegate `project-memory` once after no executable feature remains.
- Document completed features and relevant architecture/test-strategy changes. Assess digest and graph synchronization; preserve equivalent content under the project-memory contract.
- Apply ready Project Dreaming handoffs through the RED orientation procedure and record verified receipts; leave conflicts pending.
- Keep harness history outside this skill's access.

Project memory executes its six-stage workflow, including one bounded Dream-inspired consolidation pass and digest curation. Preserve evidence, IDs, uncertainty, and canonical ownership. Review scores and TDD process history remain in product records rather than feature documentation. Do not create extra ADRs during this phase without the human decision required by the orchestrator.

The orchestrator requires this delegation; missing validation or incomplete memory work must be reported rather than treated as successful synchronization. Runtime acceptance through `qa-orchestrator` is a separate workflow and is not automatically implied by the Phase C scores.

### DEPLOY

Delegate only when current user and repository rules authorize deployment. If staging, commit, push, or deployment is forbidden, record the skip and halt without those actions.

## Recovery and human control

- Interrupt a drifting run with the host's stop mechanism.
- Resume first from a valid persisted `currentPhase` other than `HALTED`, with its `activeFeatureId`. Otherwise apply the skill's ordered re-entry table against current files; do not restart an in-progress feature from planning by default.
- Change scope or architecture only after stopping active writes.
- Keep `BACKLOG.md`, `DEVELOPMENT-STATE.md`, `DECISIONS.md`, and `BOOTSTRAP-CONFIG.json` consistent when editing manually.
- Inspect `DECISIONS.md` before treating a halted loop as successful.

## Required safety properties

- The orchestrator never emulates a developer agent.
- State changes are written before delegated work starts.
- Review evidence must match the active feature and domain.
- Active skills, agent rules, user rules, and repository rules remain binding throughout delegation.
