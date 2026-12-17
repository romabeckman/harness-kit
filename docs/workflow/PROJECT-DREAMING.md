# Project Dreaming

Project Dreaming helps a team turn lessons from a software delivery into guidance about which tests to choose next time. A delivery provides the evidence for a hypothesis. If you want to test that hypothesis, you can ask Dream Evaluator to compare two isolated TDD runs. When the comparison confirms the expected benefit, the guidance can become part of the feature documentation.

```mermaid
flowchart TD
    subgraph Delivery["1 · Normal delivery"]
        T["TDD Orchestrator implements and verifies the change"]
        D["Project Dreaming reviews the feature's<br/>requirements, tests, code, and results"]
        H["Project Dreaming records candidate hypotheses<br/>and their verifiable origins"]
        X["Project Dreaming reports no hypothesis<br/>or missing evidence"]
        M1["Project Memory updates delivery<br/>documentation when needed"]

        T --> D
        D -->|Supported decision| H
        D -->|No decision or incomplete review| X
        D --> M1
    end

    subgraph Evaluation["2 · Evaluation on request in a fresh session"]
        U["Operator requests Dream Evaluator<br/>with the project and hypothesis ID"]
        E["Dream Evaluator selects a distinct task and<br/>freezes the revision and decision criteria"]
        C["Dream Evaluator prepares matched copies<br/>and in-scope and boundary controls"]
        A["TDD Orchestrator · baseline<br/>Task without the candidate guidance"]
        B["TDD Orchestrator · variant<br/>Same task with the candidate guidance"]
        I["Independent verifier checks first submissions,<br/>RED evidence, and controls"]
        V{"Dream Evaluator decides<br/>from the frozen criteria"}
        M2["Project Memory checks the handoff and<br/>publishes validated RED guidance"]
        P{"Dream Evaluator verifies the receipt<br/>and published guidance"}
        S["Dream Evaluator records the receipt<br/>and archives the published revision"]
        Q["Dream Evaluator keeps the validated revision<br/>pending and records a retry trigger"]
        R["Dream Evaluator records refutation<br/>or an inconclusive result"]
        W["Dream Evaluator reports missing prerequisites<br/>and leaves the candidate pending"]

        U --> E
        E -->|Prerequisites available| C
        E -->|Task or prerequisites unavailable| W
        C --> A
        C --> B
        A --> I
        B --> I
        I --> V
        V -->|Validated| M2
        M2 -->|Written or already current| P
        M2 -->|Conflict or interruption| Q
        P -->|Verified| S
        P -->|Not verified| Q
        V -->|Refuted or inconclusive| R
    end

    H -.->|Separate explicit request| U
    S --> N["Future TDD Orchestrator runs check<br/>the published guidance before RED"]
    N -.->|Next delivery can produce new evidence| T
```

## From delivery to hypothesis

Suppose a team adds a limit of three consecutive failed login attempts. A test checks that the system rejects a correct password once the limit is reached. If the test fails before the change and passes after it, those results show what the test caught. Project Dreaming can review the requirement, test, implementation, and recorded results and propose a hypothesis.

> When the login attempt limit changes, testing the exact point where login is blocked may catch a regression before review.

Project Dreaming saves the hypothesis with its ID and the evidence that prompted it. Project Memory can update the feature documentation to reflect the completed login change. The proposed testing guidance stays in the learning record while it awaits evaluation.

Use the ID returned by Project Dreaming to find the candidate in the owning project's `docs/harness-history/learning/active/<id>.md`. The record contains its condition, proposed test decision, prediction, and origin evidence. A `no_hypothesis` result has no candidate to evaluate. An `incomplete` result identifies the missing evidence needed to resume the review.

## Evaluate a hypothesis on request

Open a fresh session and give the evaluator the owning project and hypothesis ID. In Codex, for example:

> Use `$dream-evaluator` to evaluate the hypothesis `login-threshold-boundary` in the login project.

The evaluator reads the saved record, checks canonical Project Memory (`docs/adr/**`, `docs/.digest.md`, `docs/feature/**`), and selects an evaluation mode by `kind`—without blocking on an external ticket:

- **Mode A (`red-guidance`):** Uses an external distinct task if supplied, or synthesizes a self-contained verification task in isolated copies. Runs baseline vs. variant TDD arms and an independent verifier.
- **Mode B (`memory-rule`):** Verifies whether an architectural/testing invariant or bug-derived rule is already codified in Project Memory and enforced across code and tests. Archives already-codified rules as `codified`, or hands off uncodified rules to Project Memory (`codify_rule`).
- **Mode C (`feature-evolution`):** Verifies capability/safeguard gaps (e.g., missing brute-force login protection tagged `security`), generates a structured Feature Evolution Proposal with a validation plan under `docs/harness-history/learning/proposals/<id>.md`, and archives the hypothesis as `promoted_to_feature` for `pbb-design` or `scope-refinement`.
- **Mode D (`qa-scenario`):** Verifies runtime, E2E, browser, CLI, Docker, or installed-package checks that source-level unit tests cannot catch, saves a reusable QA scenario under `docs/harness-history/learning/qa-scenarios/<id>.md` for `qa-orchestrator` / `hrns qa`, and archives the hypothesis as `qa_promoted`.

Provide the project path and hypothesis ID. Optionally provide a distinct applicable task. The evaluator prepares the comparison, including matched copies and independent verification. If it cannot obtain a suitable task, independent sessions, or a comparable starting snapshot, it reports the missing prerequisite and a next action; the candidate remains pending.

Before seeing results, the evaluator freezes the hypothesis revision and decision criteria. Both sessions start from the same code and requirements; only one receives the proposed guidance. An independent verifier checks the first submissions, RED evidence, and in-scope and boundary controls. If both sessions catch the same failure at the same point, the comparison has shown no gain on that measure; validation on a tied primary result requires a predeclared, observed process gain.

## When guidance becomes project memory

If the evidence confirms the expected gain and the controls pass, Dream Evaluator marks the hypothesis as validated and asks Project Memory to check the evidence and publish the guidance in the feature document's `RED guidance` section. The evaluator verifies the actual publication before recording it as published. If publication conflicts or is interrupted, the validated revision remains pending for retry. Future TDD runs can then consult the guidance before choosing tests for a relevant change.

If the hypothesis is refuted or the evidence is inconclusive, the evaluator records what happened. If a suitable scenario or comparable starting point is still missing, the hypothesis stays pending.

Read the hypothesis record for the frozen criteria, results, and decision. Published and refuted records are in `docs/harness-history/learning/archived/`; validated guidance awaiting publication remains active. Check the feature document's `## RED guidance` for a confirmed publication.

## Triage at release review

The project operator asks Project Dreaming to triage active hypotheses, pending handoffs, and published guidance with reported counterevidence or changed sources. Include affected features without recent deliveries. Project Dreaming records the disposition and next action or trigger on each affected record. The operator can pass the owning project and the same hypothesis ID to Dream Evaluator to evaluate an existing candidate, resume publication, or review counterevidence for withdrawal.

Dream Evaluator saves the original publication or withdrawal handoff and records its locator in the hypothesis. To resume in a fresh session, use the same project and hypothesis ID. The evaluator checks the canonical state and recovers or retries the operation using that handoff. The archived hypothesis retains the decision, handoff locator, and verified receipt.

For example, ask Project Dreaming to “triage pending hypotheses for <project-path> before this release.” To resume a publication, ask Dream Evaluator to “resume publication of <hypothesis-id> in <project-path>.” For a published rule with counterevidence, give Dream Evaluator the same project and ID plus the source and locator that contradict it.

In the autonomous workflow, Review records accepted episodes, and Memory runs Dreaming on those episodes. Existing hypotheses can be referred through triage and evaluated by explicit request.

Deep Thinking automatically analyzes eligible episodes and evaluates newly recorded hypotheses during Memory. In other CLI modes, use `hrns run --dreaming`. To enable that workflow programmatically, set `enableDreaming: true` in `OrchestratorConfig`. Project Memory processes pending publication handoffs independently. The CLI flag `--skip-memory` skips the entire Memory phase. [SDK CLI options](../../sdk/README.md)

## Worked example

The hypothesis, test, and result below are illustrative.

**Candidate hypothesis — `login-threshold-boundary`.** When the failed-attempt limit changes, test login immediately before and at the new limit. The prediction is that this test will catch a stale limit during RED. If the run without the guidance catches the same failure at the same point, the predicted gain is refuted for this comparison.

**Test — `test_login_at_attempt_limit`.** For a limit of five, start each case with its own failed-attempt counter. For example, use a separate test account for each case if the counter is tracked per account.

| Given | When | Then |
| --- | --- | --- |
| Four failed attempts | The user enters the correct password | Login succeeds |
| Five failed attempts | The user enters the correct password | Login is blocked |

**Example evaluation result.** The new limit is five, but the starting code still blocks after three failures. The baseline tests a correct password after five failures and observes a block, so its RED test passes with the stale limit. The variant also tests a correct password after four failures. That test fails because the old limit blocks it. If the verifier confirms these first RED results and the comparison controls pass, the guidance can be published in the feature document.

### Published RED guidance

Project Memory publishes the validated guidance in the login feature document, `docs/feature/LOGIN.md` in this example. The TDD Orchestrator reads its `## RED guidance` section before choosing tests for a relevant change. The hypothesis and evaluation results stay in the learning history, and the experiment's test stays in its evaluation copy.

````markdown
# Login

A correct password is accepted before the attempt limit and blocked once the limit is reached.

## RED guidance

```json
[
  {
    "id": "login-threshold-boundary",
    "revision": 1,
    "applies_when": "The task changes the failed login attempt limit.",
    "action": "Use separate login sessions to test a correct password one failure below the new limit and at the limit.",
    "skip_when": "Existing tests already cover both sides of the new limit.",
    "sources": [
      {
        "path": "docs/feature/LOGIN.md",
        "locator": "A correct password is accepted before the attempt limit and blocked once the limit is reached."
      }
    ]
  }
]
```
````
