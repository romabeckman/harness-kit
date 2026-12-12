---
schema_version: 1
id: sandbox-runner-grant-expiry
revision: 1
status: candidate
feature_node_id: "F001"
phase: before-red
applies_when: "A task changes F001 runner-auth handling for a workflow that can outlast a temporary grant or resume after a pause."
proposed_action: "Exercise a multi-phase run with a synthetic grant valid at preparation and expired before a later CLI invocation. Assert the expired grant is not forwarded or logged and the run stops safely or requests renewed user authorization."
skip_when: "The run is contractually limited to one invocation, or equivalent coverage verifies fresh grant acquisition/expiry revalidation for later invocations."
prediction: "The test detects a run reusing the grant captured before execution after its expiry, before an agent receives it."
refutation: "Equivalent baseline coverage detects the stale-grant path, or the workflow cannot cross the grant expiry interval."
review_trigger: "The next distinct change to grant lifetime, runner invocation reuse, or sandbox resume authentication."
---

## Origin evidence

- Project `sdk`, episode `F001-1`: `docs/specs/sandbox_execution/attempt-1/TL.json`, `openPoints[1]`. The reviewer observed that expiry is checked in `SandboxAuthBroker.prepare` while the run service prepares one grant and reuses it for the workflow, and asked how a long workflow handles expiry after preparation.
- Project `sdk`, implementation: `src/sandbox/SandboxAuthBroker.ts`, `prepare` / `isCurrent`, validates `expiresAt` when preparing the grant. `src/cli/services/run-service.ts`, sandbox setup and `coordinator.create`, prepares and passes the grant before workflow execution. `src/sandbox/SandboxRunCoordinator.ts`, `create`, retains the grant in the run context and process executor.
- Project `sdk`, current test coverage: `src/sandbox/__tests__/SandboxPolicy.test.ts`, U06 grant tests cover runner binding, allowlisting and safe rejection; repository search found `expiresAt` only in the grant type and broker implementation, with no expiry-related test.
- Business contract: `docs/SANDBOX-PBB.md`, Q07 and PBI06; use temporary/intermediated credentials and ask for intervention when necessary.
- Resolution context: `docs/specs/sandbox_execution/attempt-1/handoff.json`, `validation.f001DockerE2E.runnerAuthentication`, reports a synthetic grant reaching a fake Codex CLI and redacted output. This verifies grant delivery for that scenario, not expiry during a longer run.

The issue is a reviewer-identified lifecycle gap verified against preparation/reuse code and available tests. A safe stop or renewal outcome under mid-run expiry remains a test prediction.

- Project `sdk`, session `sdk-sandbox-tdd-20261212-01`, attempt 1. `src/sandbox/__tests__/DockerSandboxProvider.test.ts`, `rechecks grant expiry between invocations without forwarding an expired grant`, checks acceptance immediately before expiry and rejection at expiry through the executor credential accessor. `src/sandbox/DockerSandboxProvider.ts`, `runnerAuthenticationEnvironment`, performs that check on invocation. This test calls the executor accessor directly. Multi-phase execution and renewal are separate coverage questions.

## Evaluations

No independent evaluation yet.

## Outcome

Candidate awaiting the next distinct runner-auth lifetime or resume change.