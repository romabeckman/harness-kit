# Interactive TDD

## Execute the shared workflow (Steps 1–6)

Execute **all 6 steps** of [tdd-orchestrator](../SKILL.md) in order. Passing tests in Step 4 is **NOT** workflow completion.

- **Step 1 (RED):** Analyze the requirement and identify what needs testing.
- **Step 2 (GREEN / REFACTOR):** Use the new tests to establish the exact requirements for the implementation.
- **Clarification:** Ask the user when a material ambiguity requires a business decision. Continue independent tasks with established requirements and keep affected work incomplete.
- **Step 5 (REQUIRED — automatic after Step 4 passes):** Delegate [Memory and Dreaming](MEMORY.md) (`project-dreaming` + `project-memory`, including missing baseline docs) without asking permission, and wait for its receipt before advancing.
- **Step 6 (REQUIRED — after Step 5):** Start an independent subagent for [Dream Evaluation](DREAM-EVALUATION.md) and wait for its report before closing TDD.

## Console output

Emit a status block at each step (Steps 1–6, including the Step 5 `project-dreaming` / `project-memory` receipt and Step 6 evaluation status).

```
📋 Step {N}: {Step Name} ({skill} — {phase})
✅ / ⚠️ / ❌  {outcome or next action}
```
