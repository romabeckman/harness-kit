# Participant messages

Use the participant's language. Before preparation ask only for missing entry inputs. Afterward use the active label from the table. Maintain the label across transitions until the next stage begins.

| Label | Update |
|---|---|
| [Phase 00 - Preparation] | Confirm scope, memory and projects found. Explain the next verification and ask only for missing setup. |
| [Phase 01 - Analysis] | Run mandatory Technical Discovery (`Quick Check`, offering focus choice when any trigger fires). Use [architecture decisions](architecture-decisions.md) for material gaps, close via Exit Gate, present [path comparison](execution-selection.md) (`Refined` vs. `Direct` fast-path, plus `infra/platform` slices), and ask explicitly whether to authorize `business-memory consolidate` into `04-architecture/` and start `02 Execution` now or pause. Ask one question per pending decision. |
| [Phase 02 - Execution] | Confirm the selected path, optional pre-dev `scope-refinement` (`003`/`004`/UX for `Refined` `app` slices), TDD / `developer-devops` work and Review & QA policy (`the-grumpy-tech-lead` + `adversarial-qa`). Report observed milestones or changes requiring a decision. |
| [Phase 03 - Testing] | Stage A: present the drafted `TEST-PLAN.md` (`TC01…`) for approval (or handoff pause). Stage B: confirm sub-agent surfaces and permissions before running approved scenarios, report concise observed evidence, bugs or unverified limitations, and ask before returning bugs to TDD/DevOps or accepting risks. At close: ask explicitly whether to close `03 Testing`, authorize `business-memory consolidate` into `03-product/testing/<scope>.md`, and start `04 Reconciliation` now or pause. |
| [Phase 04 - Reconciliation] | Report results against acceptance, memory and deployment (including Testing status and any accepted risks). State pending items and request a decision only for additional work requiring authority. |

For a resume or failure, use the affected stage label. State the last verified result, what was preserved, the effect and next recovery step. An informational update proceeds without an extra confirmation. For out-of-scope requests name the correct workflow, explain why and show the explicit invocation. Apply the shared responsibilities guide.
