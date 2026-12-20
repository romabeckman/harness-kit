# Reusable phase contract

Execute only the requested phase (01–08). Use the linked phase guide for required inputs, scope, decision rules and output content. An earlier milestone is never a prerequisite. Do not invoke another orchestrator, resolve repositories, discover packages, mutate parent documents or advance lifecycle state.

## Caller inputs

Supply phase, bounded scope, interaction mode, current records with stable IDs, applicable decisions, authority, evidence and unresolved questions. Include authorized artifact destination and constraints only for generation. Use available evidence before requesting missing facts. Missing optional inputs neither block work nor lower quality.

- Interactive (default) returns one material question to the caller, with recommended action, rationale and affected scope. Preserve exact responses separately from suggestions. Reuse resolved answers unless evidence changes.
- Autonomous returns no questions. Record grounded assumptions as provisional and unresolved conflicts as gaps. Continue independent work. Never infer acceptance, authorization or technical feasibility.
- Forward interaction mode and explicit `invocation=Orchestrated` to specialists. Restrict writes to approved generation destinations. Return effects on other phases to the caller instead of starting them.

## Internal result

Produce exactly one JSON object for the internal caller. Do NOT output conversational text. For a participant response, the [final response router](../SKILL.md#final-response-routing) takes precedence over this internal format.

```json
{"phase":"01","status":"COMPLETED","changes":[],"evidence":[],"artifacts":[],"affected_ids":[],"gaps":[],"question":null,"next_action":null}
```

| Field | Required value |
| --- | --- |
| phase | Two-digit string 01 through 08 |
| status | `COMPLETED` for the requested scope, `BLOCKED` for essential missing decisions or inputs, `FAILED` for execution failure |
| changes | Array of `{"id":"<stable ID>","kind":"<entity type>","authority":"<source status>","content":{},"refs":[]}`. Use nonempty strings, phase-specific fields in content and related IDs in refs. Identify each record by (kind, id). Use the same candidate ID for its pbi, assessment and priority records. Preserve prior IDs, exact technical fragments, qualifications, origin, supersession and retired IDs. Label new local IDs for caller reconciliation. |
| evidence, artifacts | Arrays of objects with string `locator`. Include revision, affected IDs, scope and verification limits when available. Keep evidence distinct from generated files. |
| affected_ids, gaps | String arrays. Identify affected scope, missing evidence and impact. |
| question, next_action | String or null. A pending material question blocks the dependent scope. Supply a concrete next action on failure or blockage. |

Return partial findings even on failure. Completion never implies approval. The caller validates the envelope, reconciles IDs and applies its own output contract. Omission from a partial result never deletes existing records.

## Invalid result recovery

1. If an envelope is invalid, retry the same phase once with the rejected fields and their expected values. Keep the original scope, verified records, and isolated working files. Do not publish the rejected result or repeat a verified write.
2. If the retry fails, use the last verified checkpoint. Report the validation error and the next recovery action. Submit a valid `FAILED` envelope only for independently verified evidence or gaps. Apply the error template in Interactive mode or the continuation rules in Autonomous mode.
