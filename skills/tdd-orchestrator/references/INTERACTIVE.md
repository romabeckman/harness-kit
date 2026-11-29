# Interactive TDD

## Execute the shared workflow

- In Step 1, analyze the requirement and identify what needs testing.
- In Step 2, use the new tests to establish the exact requirements for the implementation.
- Ask the user when a material ambiguity requires a business decision. Continue independent tasks with established requirements and keep affected work incomplete.
- After Step 4 passes, follow [Step 5 in Memory and Dreaming](MEMORY.md#step-5--interactive-review-and-documentation). Step 6 is reserved for the autonomous caller.

## Console output

Emit a status block at each step.

```
📋 Step {N}: {Step Name} ({skill} — {phase})
✅ / ⚠️ / ❌  {outcome or next action}
```
