# Workflow responsibilities

| Requested outcome | Owner |
|---|---|
| Product discovery, rules, UX validation prototype, PBB, commercial priority, handoff | `run-upstream` |
| Solution architecture, technical refinement, implementation, correction, tests, review, delivery reconciliation | `run-downstream` |
| Explanation or authorized memory lookup | Current skill may answer without starting another workflow |

Check before bootstrap, on resume and when intent changes. Ask a focused question for ambiguous intent. For mixed requests, isolate the out-of-scope part and continue authorized independent work. Preserve existing progress and pause affected work before acting outside the current workflow. Give the correct skill name and verified change ID when available. End with the recommended explicit invocation. Never invoke the other workflow without explicit operator confirmation; once the operator explicitly chooses to switch workflows (e.g., accepting `run-upstream` from a scope-only `run-downstream` intake prompt), execute the chosen workflow directly.

## Multiple-choice prompts

Whenever an interactive question offers 2 or more choices (including yes/no, reuse vs. revisit, or proceed vs. pause decisions), **REQUIRED:**
- Present each option on its own line labeled sequentially with uppercase letters (`A.`, `B.`, `C.`, …), placing the recommended option first with `(Recommended)` when warranted.
- For open-ended discovery, architecture, or design questions where custom alternatives are valid, include an explicit final option `<Letter>. Other — <specify your own option>` (localized, e.g., `Outros — informe sua opção/estratégia`). Omit `Other` on closed workflow gates whose valid choices are fixed by contract (e.g., handoff destination, delivery path, archival closeout).
- **PROHIBITED:** Bury choices inline in prose (e.g., *"would you prefer X or Y?"*) or use numeric (`1.`, `2.`) / lowercase (`(a)`, `(b)`) choice labels.
- End with one short question asking which letter the participant chooses.
