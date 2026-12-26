# Review and QA gates

Run after implementation completes on each changed service or project (`app` and `infra/platform`). Reuse [`the-grumpy-tech-lead`](../../the-grumpy-tech-lead/SKILL.md) (`harness-tech-lead`, **Code Review** focus) and [`adversarial-qa`](../../adversarial-qa/SKILL.md) (`harness-qa`) in **interactive Markdown mode**.

## Applicability

| Scope risk | Policy |
| --- | --- |
| Complex, multi-project, `infra/platform`, contract/API/schema change, security-sensitive or high rollback risk | **Mandatory** per changed service/project before Reconciliation. |
| Simple, localized `Direct` change | **Optional** — offer to the operator; skip only with explicit acceptance or when no risk criteria above apply. |

## Scoring and gate decision (per service/project)

Apply **`0.70` individually to each validator — NEVER average the two scores.** (`Design Stress-Test` during Technical Discovery remains unscored.)

| Result | Status | Required action |
| --- | --- | --- |
| Any **`CRITICAL`**, **`HIGH`** security vulnerability or reproducible crash *(any score)* | **BLOCKED (default — human override allowed)** | **Never advance silently.** Explain exact file/line/trigger, impact and targeted fix list. Strongly recommend fixing now (via `tdd-orchestrator` / `developer-devops` or manually) and re-verifying. Advance only if the operator **explicitly accepts the named risk(s)**; record the waived finding IDs, severity, rationale and authority in the phase record and `docs/product/DECISIONS.md` — never mark it `PASS`. |
| No `HIGH`/`CRITICAL`/crash, but **`TL < 0.70` or `QA < 0.70`** | **Needs Fix** | Present both scores (`TL` and `QA`) and prioritized targeted fixes. Ask operator (one option per line): **A.** fix now and re-verify *(Recommended)*; **B.** explicitly accept the disclosed non-critical risk and proceed. Record the decision without marking it `PASS`. |
| **`TL >= 0.70` AND `QA >= 0.70`** AND no `HIGH`/`CRITICAL`/crash | **PASS** | Close `03 Execution` and ask whether to start [04 Testing](testing.md) now or pause for another session/person to resume. List remaining `LOW`/`MEDIUM` items as optional improvements. |

## Execution and re-verification

1. **Inspect evidence per changed service/project:** Pass changed code/manifests, applicable specs (`003`/`004` when present), project `docs/adr/ARCHITECTURE.md` (agreed internal architecture, layers, dependency rules and `REQUIRED`/`PROHIBITED` code patterns from `02 Design`), Technical Discovery / macro `ARCHITECTURE.md` decisions (network, IAM/secrets, blast radius, rollback) and test/smoke results.
2. **Guide the operator before editing code (`STOP` on `BLOCKED` / `Needs Fix`):** Group findings by severity (`CRITICAL` → `HIGH` → `MEDIUM` → `LOW`) with location, trigger, impact and concise recommended fix direction. For `BLOCKED` or `Needs Fix`, **STOP and wait for the operator's choice before editing any code** (one option per line): **A.** the AI applies the targeted fixes now via `tdd-orchestrator` / `developer-devops` and re-verifies *(Recommended)*; **B.** the operator fixes them manually and signals when ready to re-run review; **C.** the operator explicitly accepts the disclosed risk(s) and proceeds to `04 Testing` (logged as unresolved risk, never `PASS`). **NEVER** start a silent rework loop or waive findings automatically.
3. **Re-verify after fixes (mandatory gate):** On rework, **PROHIBITED** to close `03 Execution` or treat findings as resolved after unit tests alone. Re-run **both** reviewers (`harness-tech-lead` + `harness-qa`) with the previous findings list so they apply their `Rework Directive` — drop resolved items, inspect only remaining or new issues, and score the **current** state. If fixes changed documented behavior, contracts, architecture, or tests, reconcile `project-memory` before closeout.
4. **Record outcomes:** Save per-service scores, verdict (`PASS` / `Needs Fix` / `BLOCKED` / `Proceeded with accepted risk` / `Waived (Direct simple)`), any explicitly accepted findings with severity/rationale/authority, unresolved debt and re-verification evidence in the `03 Execution` row of the phase record, run automatic `phase-summary` sync via `business-memory` under [linked memory sync](phase-records.md#linked-memory-sync), and ask whether to start `04 Testing` now or pause for handoff. Surface waived risks in `04 Testing` (so QA tests them), [05 Reconciliation](execution.md#reconciliation) and `docs/product/DECISIONS.md`.
