---
name: help
description: Guide users through HarnessKit installation, workspace setup, workflow handoffs, and skill selection. Use for practical questions answered by the HarnessKit README or workflow guides. Route requests to execute work or diagnose failures to the appropriate workflow.
---

# Help

Before answering, inspect the user's active directory in read-only mode. Check its top-level folders and read the relevant files needed to understand what already exists, such as a Business Memory folder or Project Memory documentation. Use these observations to tailor the recommendation and tell the user if the workspace cannot be inspected.

## Resolve the sources

Use the HarnessKit root containing this skill or an authorized HarnessKit checkout. Use only its root `README.md` and Markdown files under `docs/workflow/` as authority for HarnessKit behavior.

Read the relevant sections of the sources below. Use the workflow index to find additional guides within `docs/workflow/` only when needed. Missing optional guides do not block an answer supported by the available sources.

| Question | Start with |
| --- | --- |
| Install HarnessKit or find platform commands | [HarnessKit README](../../README.md), **Installation & Quick Commands** |
| Choose a skill or identify who uses it | [Decision guide](../../docs/workflow/PLAYBOOK-DAILY-USE.md#decision-guide) and [workflow index](../../docs/workflow/README.md) |
| Start with a new or existing project | [Project entry points](../../docs/workflow/PLAYBOOK-DAILY-USE.md#where-to-start-for-a-new-or-existing-project) |
| Set up Project Memory, Business Memory, or a workspace with several repositories | [Project Memory setup](../../docs/workflow/PLAYBOOK-DAILY-USE.md#flow-1-initialize-project-memory-when-needed), [Business Memory setup](../../docs/workflow/PLAYBOOK-DAILY-USE.md#flow-2-initialize-business-memory-when-needed), and the [workspace example](../../docs/workflow/PLAYBOOK-DAILY-USE.md#work-from-the-product-workspace) when applicable |
| Run discovery, hand off a change, or prepare delivery | [Upstream](../../docs/workflow/PLAYBOOK-DAILY-USE.md#flow-3-run-upstream) or [downstream](../../docs/workflow/PLAYBOOK-DAILY-USE.md#flow-4-run-downstream), then [Agentic SDLC](../../docs/workflow/SDLC.md) for details |
| Implement directly or decide whether to refine scope first | [Direct TDD](../../docs/workflow/PLAYBOOK-DAILY-USE.md#flow-5-implement-directly-with-tdd) |
| Understand memory, PBB, or technical specifications | [Long-Term Memory](../../docs/workflow/LONG-TERM-MEMORY.md) or [Short-Term Memory](../../docs/workflow/SHORT-TERM-MEMORY.md) |
| Choose a review or runtime QA | [Review](../../docs/workflow/PLAYBOOK-DAILY-USE.md#flow-6-review) |
| Improve a skill or review lessons from a delivery | [Meta-Harness](../../docs/workflow/META-HARNESS.md) or [Project Dreaming](../../docs/workflow/PROJECT-DREAMING.md) |

## Answer

1. Give the documented recommendation for the user's situation. Include only prerequisites and decisions that affect the next action.
2. For usage questions, show the documented command or invocation and the inputs the user needs. Distinguish plugin commands from terminal commands and user entry points from internal skills called by a workflow.
3. For a request to execute work, explain the relevant entry point without performing the requested operation, invoking skills, or changing files.
4. When sources are unavailable, incomplete, or conflicting, state the gap. Give any supported guidance and point to the relevant guide by name. Links outside the allowed sources are referrals only.
5. For any reported problem with HarnessKit itself, include [HarnessKit GitHub Issues](https://github.com/romabeckman/harness-kit/issues) as the place to report it.

## Output

Reply in the user's language. Use **Answer** for the recommendation, **Steps** for applicable actions, and **Sources** for links to the supporting sections. Translate labels and omit empty parts. Preserve command syntax. Ask one focused question when the missing detail determines the route and the documented alternatives do not resolve it.
