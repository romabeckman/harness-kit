# Human-like Testing (`03 Testing`)

Run **runtime acceptance testing** in two explicit stages — **Stage A: Test Planning** and **Stage B: Test Execution** — so a QA/tester (often a different person in another session) can design, review, approve, execute and resume tests independently. Run entirely inside `run-downstream` via **sub-agents** (no external QA SDK required). Keep this phase **human-gated**, **honest about environment limitations**, and **evidence-backed** (never fabricate test results).

## Where the Test Plan and results live (SSOT)

`run-downstream` stores its change-linked working artifacts inside Business Memory **exclusively through `business-memory`** (never direct file writes). Only external skills with their own directory conventions (`scope-refinement` → `docs/specs/`, `tdd-orchestrator` / `project-memory` → code/tests/`docs/adr/`, `troubleshooting` → `docs/troubleshooting/`) keep files outside Business Memory.

- **Linked `change:<id>`:** Persist through **`business-memory`** in `00-project-status/testing/<change-id>/TEST-PLAN.md` (status `draft → approved → executed → completed | superseded`; see [testing attachment lifecycle](../../business-memory/references/STATE-RULES.md#testing-attachment-lifecycle)). Reference it from `## DOWNSTREAM PHASE SUMMARY` (`03 Testing`, under `phase-summary` sync authority). Keep evidence concise and portable — **never** store raw logs, HTTP dumps, credentials or binary screenshots there.
- **Living product catalog (never archived):** Under `business-memory consolidate` authority, validated durable scenarios are promoted *in place* into **`03-product/testing/<scope>.md`** (`Active` / `Superseded`, indexed by the Scope Graph) so they stay with the product/domain across future changes.
- **No `change:<id>` (independent scope):** Persist locally in `<stateRoot>/docs/product/downstream/<slice-id>-tests.md` (or session-only when read-only).

## Stage A — Test Planning (elaborate & approve scenarios)

1. **Gather scope (do not duplicate prose):** Read existing living regression scenarios from **`03-product/testing/<scope>.md`** (when present via `business-memory` Scope Graph), `change:<id>` (selected PBIs, approved rules `R1…`, prototype/UX baseline), `ARCHITECTURE.md` / Technical Discovery boundary contracts (auth, errors, timeouts, NFRs), `004-*-test-scenarios.md` (when present — cite IDs, do not copy) and **`02 Execution` Code Review findings / accepted risks** so risky or waived areas get explicit coverage.
2. **Draft or reuse `TEST-PLAN.md`** (reuse on resume; never silently overwrite approved rows):

```markdown
# Test Plan — <change-id or slice-id>
- Origin change: <change:<id> (reviewed rev: <rev>) | none (independent)>
- Status: <draft | approved | executed | completed | superseded>
- Target & surfaces: <URL / CLI dir / API | Web/UI | CLI | Infra smoke — NO secrets>
- Auth & data safety: <test fixture/profile; read-only vs. mutating allowed>
- Out of scope / limits: <e.g., no prod data, no load test, no real charges>

## Scenarios
| ID | Surface | Priority | Scenario (Given / When / Expected) | Source | Status | Evidence |
| --- | --- | --- | --- | --- | --- | --- |
| TC01 | API | high | <Given/When/Expected observable result> | <PBI/rule/004/TD/Review risk> | PENDING | - |

## Run history
| Round | Scenario | Result | Summary / fix reference |
| --- | --- | --- | --- |
```

3. **Human review gate (STOP):** Present the drafted `TEST-PLAN.md` for the QA/operator to approve, edit, add edge cases or remove scenarios. Mark `Status: approved` only after explicit confirmation.
4. **Optional handoff pause:** Ask whether to **(a) start Stage B (Test Execution) now**, or **(b) stop here with `TEST-PLAN.md: approved`** so another person/session can execute later.

## Stage B — Test Execution (sub-agents against approved `TCxx`)

1. **Permission gate:** Ask explicit operator permission before starting local servers, hitting non-local targets, or running state-mutating requests. Never pass raw credentials, tokens or secrets to sub-agents.
2. **Dispatch sub-agents by surface** strictly against approved `PENDING`/`FAIL`/`BLOCKED` rows (on resume, skip `PASS` unless code changed):
   - **API / Backend / BFF:** real HTTP checks (`curl`) covering happy paths, validation errors, auth rejection, missing resources and boundary cases against the contract.
   - **Frontend / Web UI:** browser-capable sub-agent when available — open the target URL, inspect startup/console/network errors, exercise user journeys (clicks, forms, navigation, error states, key responsive states) and capture concise DOM/visual evidence. If no browser tool is available, report the limitation honestly (HTTP-only checks never validate rendered UI).
   - **CLI / Infra smoke:** check exit codes, stdout/stderr, health probes, routing/timeout rules or dry-run readiness without destructive changes.
3. **Update each `TCxx` row** (`PASS` | `FAIL` | `BLOCKED` | `SKIPPED`) with concise observed evidence (status/key JSON fields, DOM/console summary, exit code, or exact blocker reason) via `business-memory` (when linked) or local file (when independent).

## Outcomes and return to development

| Outcome | Status | Action |
| --- | --- | --- |
| All approved scenarios `PASS` (or explicitly `SKIPPED`) with evidence | **PASS / `completed`** | Advance to [04 Reconciliation](execution.md#reconciliation). |
| Environment, server, network, browser or permission blocked execution | **Limited / Pending** | State **exactly** what ran vs. what could not run and why. Ask operator: unblock and retry, leave `pending`, or proceed with explicit waiver (`Waived (reason)`). |
| Bug or unexpected behavior found | **BUG / FAIL** | Explain `TCxx`, target, steps/request, expected vs. observed evidence and impact. Ask operator: **(a) fix now via `tdd-orchestrator` (write a failing test reproducing the bug first!) or `developer-devops`, then re-test affected `TCxx`** *(recommended)*, **(b) fix manually and signal to re-test**, or **(c) explicitly accept the disclosed risk and proceed to `04 Reconciliation`** (logged as `Proceeded with accepted risk` in `TEST-PLAN.md`, the phase record and `docs/product/DECISIONS.md` — never `PASS`). |

## Closing `03 Testing` (explicit gate)

Before closing `03 Testing` and entering `04 Reconciliation`, save the phase record (and request `phase-summary` sync via `business-memory` when linked and authorized) and ask the operator **one explicit closing confirmation**:

1. **Close `03 Testing`** (`TEST-PLAN.md: completed` — keeping `## Run history`, limitations and any accepted risks intact).
2. **Consolidate now?** When `change:<id>` is linked, ask whether to authorize **`business-memory consolidate`** to promote validated durable (`PASS`) scenarios *in place* into living **`03-product/testing/<scope>.md`** (`Active` / `Superseded`) now, or leave consolidation **`pending`** for `04 Reconciliation` / before archival.
3. **Next phase?** Ask whether to **start `04 Reconciliation` now** or **stop here** so another person/session can resume later.

WAIT for the operator's answer before calling `consolidate` or advancing to `04 Reconciliation`.
