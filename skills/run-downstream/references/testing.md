# Human-like Testing (`04 Testing`)

Run **runtime acceptance testing** in two explicit stages — **Stage A: Test Planning** and **Stage B: Test Execution** — so a QA/tester (often a different person in another session) can design, review, approve, execute and resume tests independently. Run entirely inside `run-downstream` via **sub-agents** (no external QA SDK required). Keep this phase **human-gated**, **honest about environment limitations**, and **evidence-backed** (never fabricate test results).

## Where the Test Plan and results live (SSOT)

`run-downstream` stores its change-linked working artifacts inside Business Memory **exclusively through `business-memory`** (never direct file writes). Only external skills with their own directory conventions (`scope-refinement` → `docs/specs/`, `tdd-orchestrator` / `project-memory` → code/tests/`docs/adr/`, `troubleshooting` → `docs/troubleshooting/`) keep files outside Business Memory.

- **Linked `change:<id>`:** Persist through **`business-memory`** in `00-project-status/testing/<change-id>/TEST-PLAN.md` (status `draft → approved → executed → completed | superseded`; see [testing attachment lifecycle](../../business-memory/references/DOWNSTREAM-SYNC.md#testing-attachment-lifecycle)) and link it from `## DOWNSTREAM PHASE SUMMARY` (`04 Testing`) automatically under [linked memory sync](phase-records.md#linked-memory-sync). Never fall back to local `<slice-id>-tests.md` for a verified active linked change unless read-only, explicitly declined or blocked. Keep evidence concise and portable — **never** store raw logs, HTTP dumps, credentials or binary screenshots there.
- **Living product catalog (never archived):** Once the operator approves `04 Testing`, automatically promote durable validated `PASS` scenarios *in place* into **`03-product/testing/<scope>.md`** (`Active` / `Superseded`, indexed by the Scope Graph) via `business-memory consolidate` under [linked memory sync](phase-records.md#linked-memory-sync) (both change-linked and process-scoped Business Memory runs) so they stay with the product/domain across future changes.
- **No `change:<id>` (process-scoped or independent scope):** Persist the working `TEST-PLAN` locally in `<stateRoot>/docs/product/downstream/<slice-id>-tests.md` (or session-only when read-only); when linked to Business Memory (`02-processes/<scope>/`), still auto-promote approved `PASS` scenarios into `03-product/testing/<scope>.md` at closeout.

## Stage A — Test Planning (elaborate & approve scenarios)

1. **Gather scope (do not duplicate prose):** Read existing living regression scenarios from **`03-product/testing/<scope>.md`** (when present via `business-memory` Scope Graph), `change:<id>` (selected PBIs, approved rules `R1…`, prototype/UX baseline), `ARCHITECTURE.md` / Technical Discovery boundary contracts (auth, errors, timeouts, NFRs), `004-*-test-scenarios.md` (when present — cite IDs, do not copy) and **`03 Execution` Code Review findings / accepted risks** so risky or waived areas get explicit coverage.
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
4. **Optional handoff pause:** Ask (one option per line): **A.** start Stage B (Test Execution) now *(Recommended)*; **B.** stop here with `TEST-PLAN.md: approved` so another person/session can execute later.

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
| All approved scenarios `PASS` (or explicitly `SKIPPED`) with evidence | **PASS / `completed`** | Apply [Closing `04 Testing`](#closing-04-testing-explicit-gate) (transversal closeout, automatic `linked memory sync` + `03-product/testing/<scope>.md` promotion, and transition to `05 Reconciliation`). |
| Environment, server, network, browser or permission blocked execution | **Limited / Pending** | State **exactly** what ran vs. what could not run and why. Ask operator: unblock and retry, leave `pending`, or proceed with explicit waiver (`Waived (reason)`). |
| Bug or unexpected behavior found | **BUG / FAIL** | Explain `TCxx`, target, steps/request, expected vs. observed evidence and impact. Ask operator (one option per line): **A.** fix now via `tdd-orchestrator` (write a failing test reproducing the bug first!) or `developer-devops`, then re-test affected `TCxx` *(Recommended)*; **B.** fix manually and signal to re-test; **C.** explicitly accept the disclosed risk and proceed to `05 Reconciliation` (logged as `Proceeded with accepted risk` in `TEST-PLAN.md`, the phase record and `docs/product/DECISIONS.md` — never `PASS`). |

## Closing `04 Testing` (explicit gate)

Mark `TEST-PLAN.md: completed` (preserving `## Run history`, limitations and any accepted risks), then apply [Transversal Phase Closeout](closeout.md) for **`04 Testing`**: save the phase record, run automatic [linked memory sync](phase-records.md#linked-memory-sync) via `business-memory` (`phase-summary` + promotion of validated `PASS` scenarios into `03-product/testing/<scope>.md`), and ask whether to start `05 Reconciliation` now or pause for another person/session. If the operator already instructs closing the test/cycle (e.g. "encerrar teste com sucesso"), run [05 Reconciliation](execution.md#reconciliation) — including automatic `delivery checkpoint` sync — before closing.
