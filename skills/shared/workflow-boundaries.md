# Workflow responsibilities

| Requested outcome | Owner |
|---|---|
| Product discovery, rules, UX validation prototype, PBB, commercial priority, handoff | `run-upstream` |
| Solution architecture, technical refinement, implementation, correction, tests, review, delivery reconciliation | `run-downstream` |
| Explanation or authorized memory lookup | Current skill may answer without starting another workflow |

Check before bootstrap, on resume and when intent changes. Ask a focused question for ambiguous intent. For mixed requests, isolate the out-of-scope part and continue authorized independent work. Preserve existing progress and pause affected work before acting outside the current workflow. Give the correct skill name and verified change ID when available. End with the recommended explicit invocation. Never invoke the other workflow without explicit operator confirmation; once the operator explicitly chooses to switch workflows (e.g., accepting `run-upstream` from a scope-only `run-downstream` intake prompt), execute the chosen workflow directly.
