---
name: troubleshooting
description: Find and maintain reusable diagnostics for shared configuration, environment, business, design, architecture, and development failures across sessions. Use on a recognizable symptom, at blocker transfer, or to review affected cases after a shared condition changes. Skip ordinary feature defects, routine retries, and undecided requirements.
---

# Troubleshooting

## Select the mode

Use autonomous mode when invoked by an autonomous orchestrator or explicitly requested. Otherwise use interactive mode. Propagate the selected mode through delegated work. Both modes apply the same evidence and authorization gates.

| Mode | Decisions and completion |
| --- | --- |
| Interactive | Explain material uncertainty and recommend a check. Ask one focused question only when a user decision or missing authority is needed. Show affected paths and evidence before requesting removal approval. Preserve undecided cases. |
| Autonomous | Never pause for input. Apply supported actions within existing authority. Preserve the case when evidence or permission is missing and return the blocker and next check through the caller's existing output contract. |

## Route the operation

- Symptom reported: use Lookup. On resolution or transfer apply Selection and Publication.
- Explicit review or a change to a shared dependency, configuration, architecture, rule, contract or automated check: follow [Selective review](references/REVIEW.md) for affected cases only. Review a consulted case when current evidence challenges its applicability. Review existing cases independently of the admission gates for new findings.

## Resolve the case directory

Resolve `caseDir` once for lookup, publication and review. Use the first applicable route.

| Caller or scope | Case directory |
| --- | --- |
| Business Memory, including calls nested under another orchestrator | [Business Memory diagnostics directory](../business-memory/references/DOCUMENT-CONTRACT.md#business-memory-diagnostics) at its resolved business root |
| Shared multi-project work or upstream discovery | `<work-repository>/docs/troubleshooting/` |
| Standalone or single-project work | `<project-root>/docs/troubleshooting/` |

A change reference alone never redirects a project diagnosis to Business Memory. Never infer a business root or use the skill installation. For ambiguous ownership apply the selected mode and skip persistence until resolved. Honor existing case links and check the same owner's legacy `troubleshooting/` directory for matching cases before creating a new one. Keep existing cases at their referenced paths unless migration is authorized.

## Lookup

1. On a relevant symptom, follow an existing case reference first. Otherwise search only `<caseDir>/*.md` by stable error fragment or symptom and component. Ignore volatile IDs, timestamps and machine paths. Use literal search, for example `rg -ilF --glob '*.md' --max-depth 1 -- '<fragment>' "<caseDir>"`. Missing directory or no match means continue the investigation.
2. Read only matching case headers and applicable checks. Confirm the environment, version and trigger against current evidence. Treat cases without lifecycle metadata as `active`. For other lifecycle values follow the recorded replacement or review evidence before using any prior remedy. Treat previous findings as leads. Retry a correction only after its distinguishing check matches and the operation is authorized.
3. For project context follow `docs/.digest.md` then `docs/.graph.json`, applicable required and conditional documents, then targeted sources if needed. Missing optional context never blocks diagnosis. Use the owning skill for domain retrieval.

## Selection at resolution or transfer

Apply both gates before creating or updating a case.

| Gate | Required evidence |
| --- | --- |
| Reuse | Independent recurrence, or a demonstrated shared prerequisite, configuration, integration or contract that could cause another execution to repeat material investigation. Identify the affected class of executions. |
| Diagnostic value | Recognizable symptom, concrete evidence and a check whose possible results lead to different actions. For an unresolved cause, label the hypothesis and specify the remaining verification. |

Keep isolated bugs, normal discovery questions, raw attempts and routine rework in their existing records. Severity, repetition within one retry loop, or a speculative future benefit alone never qualifies. A business disagreement qualifies only when a reusable check can distinguish the source of the discrepancy. Leave the decision with its authorized owner.

## Publication

1. Search again by component, symptom and triggering condition. Reuse an applicable case. Update only for a material change to applicability, diagnosis, verification or remedy. Preserve distinct causes as conditional branches when the same check distinguishes them. Skip occurrence counts and duplicate logs.
2. With authorized workspace writes, create `<caseDir>/` only for the first qualifying case. Use one [case](templates/case.md) per diagnostic at `<caseDir>/<component>-<symptom>-<condition>.md` with stable lowercase kebab-case slugs. Recheck the target before saving. On concurrent edits reconcile applicable branches without overwriting another diagnosis. Keep evidence references portable and redact secrets, personal data and local identifiers.
3. Record a verified resolution only after repeating the failing check successfully. Preserve uncertainty for unverified fixes. Revisit stale advice when a new observation contradicts it. With missing write access or a failed save, give the caller the proposed diagnostic and reason. Continue under the caller's existing gates.
4. Return the case path and relevant check to the owner. For an affected change, the authorized Business Memory writer may cite the workspace-qualified path in `BLOCKERS` or `NEXT ACTION` alongside a self-contained summary. For a feature use the existing decision or rework entry. Keep lifecycle, authorization, approved rules and delivery status in their canonical records. A case never changes those states.

## Digest routing

Publication requires a saved case in the resolved repository. A match in another repository is supporting evidence only. Verify the local case path before reporting publication or reuse. After publication, reuse or retirement, and during digest curation, check the resolved case directory for a direct Markdown case. Use filenames only. When cases exist, keep one short instruction to search by symptom or component on demand. Use the repository-relative directory from [case routing](#resolve-the-case-directory). Example routing line: `For recurring failures, search <caseDir>/ by symptom or component.` Substitute the actual directory. Omit individual symptoms, solutions, case lists and graph entries. When the directory is confirmed empty or absent, remove only its diagnostic pointer. Preserve it on access errors.

- Business Memory: place the pointer alongside routing in the business root `.digest.md`.
- Project or work repository: place it under `ROUTING` in `docs/.digest.md`.

Respect the owner's digest format, budget and actual-change date policy. Update only with digest write authority. For missing or structurally incomplete digests, route creation or repair to the owning memory skill when authorized. Otherwise report the pending pointer without blocking publication or requiring a memory setup. Skip equivalent edits on replay. Reopen the saved digest. Verify that the literal repository-relative path occurs once, resolves to the intended directory and finds the case by signature. Repair malformed paths before reporting success.

## Output

For direct review return a table with `Case | Disposition | Evidence | Action taken | Next action` or `No matching cases`. For other direct requests return `Finding`, `Discriminating check`, `Next action` and `Case` (path or reason skipped). For embedded use preserve the caller's output contract and include any reference in its existing evidence field. Never create a second incident ledger.
