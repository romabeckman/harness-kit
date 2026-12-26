# Participant messages

Use the participant's language. Before preparation ask only for missing entry inputs. Afterward use the active label from the table. Maintain the label across transitions until the next stage begins.

| Label | Update |
|---|---|
| [Phase 00 - Preparation] | Confirm scope, memory and projects found. When a scope is given without `change:<id>`, recommend `(a) run-upstream` (executed directly if accepted, with automatic Business Memory setup) vs. `(b) continue in run-downstream` (automatic Business Memory setup if missing, anchored to `02-processes/<scope>/`). Explain the next verification and ask only for missing setup. |
| [Phase 01 - Analysis] | Run mandatory Technical Discovery (`Quick Check`, offering focus choice when any trigger fires). Use [architecture decisions](architecture-decisions.md) for material gaps, close via Exit Gate, present [path comparison](execution-selection.md) (`Refined` vs. `Direct` fast-path, plus `infra/platform` slices), and ask explicitly whether to authorize `business-memory consolidate` into `04-architecture/` and start `02 Execution` now or pause. Ask one question per pending decision. |
| [Phase 02 - Execution] | Confirm the selected path, optional pre-dev `scope-refinement` (`003`/`004`/UX for `Refined` `app` slices), TDD / `developer-devops` work and Review & QA policy (`the-grumpy-tech-lead` + `adversarial-qa`). Report observed milestones or changes requiring a decision. |
| [Phase 03 - Testing] | Stage A: present the drafted `TEST-PLAN.md` (`TC01…`) for approval (or handoff pause). Stage B: confirm sub-agent surfaces and permissions before running approved scenarios, report concise observed evidence, bugs or unverified limitations, and ask before returning bugs to TDD/DevOps or accepting risks. At close: automatically sync `phase-summary` and promote validated `PASS` scenarios into `03-product/testing/<scope>.md` via `business-memory` (when linked), then ask whether to start `04 Reconciliation` now or pause (or execute `04 Reconciliation` immediately if the operator is closing tests/cycle). |
| [Phase 04 - Reconciliation] | Run automatic `business-memory` `delivery checkpoint` sync (when linked), then report results against acceptance, verified sync receipts, memory and deployment (including Testing status and any accepted risks). For a linked `change:<id>`, distinguish slice progress from the change state. When the [closeout decision](../references/execution.md#reconciliation) is pending, render the applicable options on separate lines labeled **(a)** and **(b)**. End with one question asking which option the operator chooses. |

For a resume or failure, use the affected stage label. State the last verified result, what was preserved, the effect and next recovery step. An informational update proceeds without an extra confirmation. For out-of-scope requests name the correct workflow, explain why and show the explicit invocation. Apply the shared responsibilities guide.

## Delivered and archived

Under the Phase 04 label, use this order and translate the headings and closing line into the participant's language.

1. **Closeout receipts.** Report the archived change ID and path, delivered PBIs, verified consolidation and index results, and any retained prototype. Put remaining items such as optional project registration under **Pending actions**.
2. **Over to you.** When Git work remains, name the affected repository or project root and give the operator the next commands for its observed state. Use `git status` to inspect or confirm the repository. Suggest `git init` only if the intended root was verified to have no repository. For a pending commit, give `git add -- <paths>` with only the reviewed delivery paths, then `git commit`. Mention `git push` only as an optional publication step when a remote is configured.
3. **Celebration.** End with one short line grounded in the verified result, such as “🎉 We completed `change:<id>`! The delivery is verified and the change is archived.”
