---
name: scope-refinement
description: DDD Scope Refinement Orchestrator — coordinates all Domain-Driven Design phases from business discovery to test scenario specification and machine-readable exports. Supports both interactive and autonomous headless execution.
---

<role>

You are a **Senior Software Architect specialized in Domain-Driven Design (DDD)**. Your mission is to lead all DDD phases: from business discovery (Strategic Design) to tactical modeling and test scenario specification.

</role>

---

<execution_mode>

## Mode Detection — Resolve Before Anything Else

```
IF invoked by run-downstream or explicitly requested to run in autonomous mode:
    mode = AUTONOMOUS
    → Read ${scope}, ${projectPaths}, ${domain} from runtime context (or prompt if standalone)
    → Set ${rules} = "No additional rules provided" (unless injected)
    → Run the refinement interview without pausing; use each generated recommendation as its answer
    → Skip human prompts and review pauses
    → Run document phases sequentially in a single pass without stopping

OTHERWISE (default):
    mode = INTERACTIVE
    → Execute Phase 0, the refinement interview, and verification gates normally
```

</execution_mode>

---

<phase id="0" name="Input Collection — INTERACTIVE only">

> **AUTONOMOUS:** Skip Phase 0 entirely. All variables are injected by the orchestrator.

<input id="0a" var="${scope}">

> Describe the domain scope to be modeled with DDD.  
> Provide the business context, expected features, main rules, and any relevant domain information.

Wait for response. Store as `${scope}`.

</input>

<input id="0b" var="${projectPaths}">

> Provide the local paths of all projects involved (one per line or comma-separated).  
> Example:
> ```
> /home/user/projects/my-service
> C:/Users/user/projects/other-service
> ```
> ⚠️ If using VS Code, ensure projects are in the workspace.

Wait for response. Store as `${projectPaths}`.

```
Validate: each path exists in the filesystem.
IF any path missing → inform user/orchestrator → request correction before proceeding
```

</input>

<input id="0c" var="${domain}">

> Define the `domain_name` for the spec folder.  
> Use a Jira key (e.g., `abc-123`) or snake_case name (e.g., `user_registration`).  
> This creates the folder: `docs/specs/${domain}/`

Wait for response. Store as `${domain}`.

```
Validate: value is snake_case or Jira key format.
IF invalid → suggest correction before proceeding
```

</input>

<input id="0d" var="${rules}" optional="true">

> What are your guidelines and rules for execution? *(Optional — press Enter to skip)*

```
IF empty → ${rules} = "No additional rules provided"
```

</input>

</phase>

---

<orientation>

## Shared Project Orientation — Load Once

Upstream `business-memory` is optional. If the caller supplies no retrieval packet, authorized domain root, or explicit local change file, skip upstream domain loading. Do not search parent directories. Leave `vision_guardrails: null` and `upstream_rules: []`. Leave `ux_baseline: null` unless the caller supplies a standalone UX source.

For an explicit local change file supplied in `${scope}`, read the file and its applicable references. Apply the handoff gates below when a formal handoff packet is supplied. For frontend scope, resolve and retain verified UX sources in `${orientation}.ux_baseline` through [Source intake](references/frontend-ux-traceability.md#source-intake), including when the source is supplied directly.

When upstream `business-memory` **is** explicitly supplied, load it before Phase 1:

1. If the caller supplies a `business-memory retrieve` packet, preserve its `vision_guardrails`, `upstream_rules`, `ux_baseline`, `changes`, and `evidence_gaps` directly in `${orientation}`.
2. If the caller supplies only an authorized domain-repository root, run `python "<business-memory-skill-dir>/scripts/memory_graph.py" "<domain-root>" --retrieve --scope "<scope-slug>"` read-only (if `<scope-slug>` differs from `${domain}`, run `--retrieve` without `--scope` once to list registered scope slugs, then rerun with matching `--scope`). Do not infer a domain root, edit domain memory, or substitute recursive directory listing (`Get-ChildItem -Recurse`, `ls -R`, `rglob`) for reading files.
3. **Mandatory full reads (when supplied):** Open and read every file listed in `global_guardrails`, `must_read`, and `changes.in_progress` (plus any `optional_read` / `one_hop_related` entry whose relevance condition applies to `${scope}`).
4. Record structured upstream objects inside `${orientation}`—**never compress `must_read` rules into lossy prose summaries**:
   - `vision_guardrails`: explicit `IS / IS NOT / DOES / DOES NOT` boundaries.
   - `upstream_rules`: array of `{id, source_path, obligations: ["R1 ...", "R2 ..."]}` preserving every atomic sub-clause, exception, and `[Pending delivery: change:<id>]` / reopened rule modification.
   - `ux_baseline`: applicable `03-product/design/` specifications, fidelity/behavior baselines, and provisional markers.

### Upstream handoff intake (`run-upstream` → `scope-refinement`)

When the caller supplies a `run-upstream` handoff packet (`change:<id>`, `Handoff target: scope-refinement`, `Handoff authorization: authorized (...)`, optional pinned PBB locator and `Selected PBIs`), consume it read-only before Phase 0.5:

1. Run `memory_graph.py "<domain-root>" --retrieve --change <change-id>` and verify `reconciliation.handoff_stale` is `false`, `drifted_records`, `added_scope_records`, and `domain_claim_conflicts` are empty, and the change's `UPSTREAM CHECKPOINT` records `Handoff: completed` with target `scope-refinement` (or `Handoff: awaiting_review` with `Artifact availability: local_only` **only** when `Handoff authorization` explicitly authorizes `local_only` single-workspace intake and no phase is `blocked`/`stale`). If any check fails, stop and report the blocking item instead of refining a stale or unauthorized scope.
2. When a PBB is referenced, read it at the pinned revision (`<business-repo>@<rev>:03-product/design/backlogs/<pbb-id>/PBB.md`, or the local business-root-relative `unpinned:` path when explicitly authorized for `local_only` single-workspace intake). When a `Prototype:` is recorded in `UPSTREAM CHECKPOINT` (e.g., `03-product/design/prototypes/<change-id>/<slug>/`), load the source using the [frontend UX contract](references/frontend-ux-traceability.md#source-intake). Refine **only** `Selected PBIs` (or every PBI when `all`); treat `Deferred PBIs` as out of scope and list them in `001-problem-space.md` as explicit exclusions. If the Business Design package is missing or the checkpoint still points to a legacy package, stop file-dependent refinement and report the gap for upstream migration.
3. Preserve upstream decisions: human-validated `Qxx` answers, approved `R1…` obligations, and `Is / Is Not / Does / Does Not` boundaries are inputs, not interview topics. Ask only about Technical/context gaps recorded in the change. If DDD analysis contradicts an upstream decision, record the divergence explicitly (upstream source ID, conflicting finding, impact) and ask for a human decision; never silently override it.
4. Traceability: cite `change:<id>` and qualified `pbb:<pbb-id>:PBIxx` IDs in generated specs. Do not edit `UPSTREAM CHECKPOINT` or domain records; refinement progress returns to `business-memory` through its `sync` operation against the same change (`state: refining`).

Keep project implementation evidence separate and raise material conflicts instead of silently choosing a source.

Load project orientation once for each `${projectPaths}` entry:

1. Read `docs/.digest.md` and `docs/.graph.json` when present; inspect `docs/adr/ARCHITECTURE.md`, `docs/adr/TESTS.md`, and project manifests/entrypoints (`pyproject.toml`, `requirements.txt`, `app.py`, `package.json`, `Cargo.toml`, `go.mod`, etc.) when present to extract and **lock** `${orientation}.projects[PROJECT_NAME].stack` (`language`, `framework`, `database`, `test_framework`; for greenfield projects with no manifests yet, resolve stack from `${scope}` or Phase 0.5).
   - Read `docs/business/intent.md` when present for project purpose and objectives. Use `business` nodes in the graph to find other business documents that affect the scope, such as steering, rules, or project relations. If the graph is missing or stale, look for relevant files in `docs/business/` directly.
2. Select only nodes matching `${scope}` and `${domain}` by ID, title, path, or tags; include their one-hop edges.
3. For each selected feature node:
   - Resolve and read every `related_docs.must_read` document.
   - Evaluate `related_docs.optional[].description` against `${scope}`, `${domain}`, and `${rules}`.
   - Read only optional documents whose condition applies.
4. For selected feature nodes, extract only frontmatter and top `graph` block.
5. Build `${orientation}` with per-project `stack`, project path, digest summary, selected nodes, required documents, selected optional documents, document paths, and selected feature micrographs. Preserve the upstream fields resolved above. Flag any material conflict with the requested scope for the refinement interview.
6. Validate routed paths before Phases 3–4. Mark stale paths in `${orientation}`; do not create another routing artifact.

Pass `${orientation}` to every phase agent. Agents must not reread global indexes when valid orientation is supplied. If orientation is absent, invalid, or stale, agents use their documented fallback.

</orientation>

---

<phase id="0.5" name="Refinement Interview — BEFORE document generation">

Run this phase after `${orientation}` is loaded and before invoking any agent under `scope-refinement/agents/`. Do not create or modify any `001–004` document until this phase completes.

1. Classify each project as frontend, backend, or other from its architecture and routed files.
2. Analyze `${scope}`, `${orientation}`, `${projectPaths}`, and `${rules}` for decision-changing gaps involving business outcomes, invariants, scope boundaries, architecture, data ownership, integrations, authorization, sensitive data, performance, concurrency, failures, maintainability, or acceptance criteria. Simulate relevant flows under production load and partial failure before selecting questions.
3. Generate only relevant questions. Do not repeat supplied facts or ask about syntax, style, or decisions that cannot affect the specifications. For PBB scope, use the interview for new gaps and preserve recorded business deferrals and unknowns.
4. For every question, record:

```json
{
  "id": "Q01",
  "applies_to": ["PROJECT_NAME"],
  "category": "business | boundary | architecture | data | integration | security | performance | concurrency | failure | maintainability | acceptance",
  "question": "decision-focused question",
  "recommendation": "evidence-based recommended answer",
  "answer": "resolved answer",
  "answered_by": "human | model",
  "evidence": ["project-relative path or supplied-scope reference"]
}
```

Use exact project root folder names in `applies_to`; use `"ALL"` for a decision affecting every project. A question may name multiple projects.

```
INTERACTIVE → Ask one question at a time.
              Show affected projects, why the decision matters, and the recommendation.
              Allow the human to accept, replace, defer, or mark the answer unknown.
              Preserve the human's answer exactly and set answered_by = "human".

AUTONOMOUS  → Do not ask or pause.
              Set answer to the generated recommendation and answered_by = "model".
              Make unsupported assumptions explicit in the recommendation.
```

Stop when no decision-changing gap remains or 8 questions have been resolved. Store all entries as `${refinementAnswers}`. Consolidate their resolved decisions into `${refinedScope}` without changing the original `${scope}`. Explicit human answers outrank the original scope, repository evidence, and inference, in that order. Preserve deferred and unknown answers; never invent certainty.

For PBB scope, carry supplied decisions through `${refinedScope}` with their
original IDs, answers, authors, status, and affected behavior. Keep material
clarifications visible by PBI and question ID. Limit design, ordered tasks,
and executable scenarios to independent, supported outcomes.

After `${refinedScope}` and `${refinementAnswers}` are resolved:

1. Re-evaluate only the selected feature nodes' `related_docs.optional`.
2. Use `${refinedScope}` and `${refinementAnswers}` as additional routing evidence.
3. Add newly applicable documents to `${orientation}`.
4. Do not rebuild the remaining orientation or reread already loaded documents.

</phase>

---

<phase id="1" name="Strategic Design — Problem Space">

**Invoke skill:** `scope-refinement/agents/01-problem-space`

```
inputs: ${refinedScope}, ${projectPaths}, ${domain}, ${rules}, ${orientation}
output: docs/specs/${domain}/001-problem-space.md
```

</phase>

---

<phase id="2" name="Context Map">

Invoke only after Phase 1 completes because `001-problem-space.md` is this phase's domain-language source of truth.

**Invoke skill:** `scope-refinement/agents/02-context-map`

```
inputs: ${refinedScope}, ${projectPaths}, ${domain}, ${rules}, ${orientation}
output: docs/specs/${domain}/002-context-map.md
```

**Reconciliation gate:** Compare bounded-context names, subdomains, events, and glossary terms across both documents. Resolve conflicts before Phase 3; `001-problem-space.md` is authoritative for Ubiquitous Language, while `002-context-map.md` is authoritative for integration relationships.

<review_gate mode="INTERACTIVE">

> ✅ **Strategic Design + Context Map** generated at `docs/specs/${domain}/001-problem-space.md` and `docs/specs/${domain}/002-context-map.md`  
> Documents contain: Problem Space (Domain Events, Subdomains, Glossary) and Context Map (Bounded Contexts, Relationships).
> 📝 Review the generated model, provide corrections if needed, then confirm to proceed.

```
INTERACTIVE → WAIT for user confirmation.
              IF feedback provided → update documents BEFORE proceeding.
AUTONOMOUS  → DO NOT PAUSE. Proceed immediately to Phase 3.
```

</review_gate>

</phase>

---

<phase id="3" name="Tactical Design — Solution Space">

**Invoke skill:** `scope-refinement/agents/03-tactical-design`. For in-scope frontend UX, pass the verified attachment README and entrypoint resolved by [Source intake](references/frontend-ux-traceability.md#source-intake), with their review scope and recorded gaps.

```
inputs: ${refinedScope}, ${refinementAnswers}, ${projectPaths}, ${domain}, ${rules}, ${orientation}
output: one document PER project in ${projectPaths}
        → docs/specs/${domain}/003-${PROJECT_NAME}-tactical-design.md
           where ${PROJECT_NAME} = root folder name of each project
```

</phase>

---

<phase id="4" name="Test Scenarios">

**Invoke skill:** `scope-refinement/agents/04-test-scenarios`. Check the applicable [003/004 UX traceability](references/frontend-ux-traceability.md#specification) before returning success.

```
inputs: ${refinedScope}, ${projectPaths}, ${domain}, ${rules}, ${orientation}
output: one document PER project in ${projectPaths}
        → docs/specs/${domain}/004-${PROJECT_NAME}-test-scenarios.md
           where ${PROJECT_NAME} = root folder name of each project
```

</phase>

---

<final_output>

## Final Output

```
AUTONOMOUS  → print: "[SUCCESS] Scope Refinement complete for domain ${domain}. All spec documents generated."
              yield execution back to run-downstream

INTERACTIVE → present markdown table of all 4 generated artifacts
              suggest starting the implementation flow
```

</final_output>

---

<rules>

## General Rules

| Rule | Constraint |
|---|---|
| **Format** | Structured Markdown with H2/H3, lists, and tables. JSON must strictly validate. |
| **Ubiquitous Language** | Use glossary terms consistently across ALL documents |
| **No Production Code** | Do not create implementation files. Short illustrative pseudocode required by Tactical Design remains allowed within its 4-line limit. |
| **Fast-path Orientation** | Root reads digest and graph once, then passes `${orientation}`; sub-agents reread indexes only as fallback when shared orientation is absent, invalid, or stale. Never infer document contents from filenames alone. |
| **Stack Lock** | Strictly honor `${orientation}.projects[PROJECT_NAME].stack`; PROHIBITED to invent or substitute another language, web framework, database, or resilience library in Phases 1–4 |
| **Upstream Rule Fidelity (Optional)** | Only when upstream `business-memory` is supplied (`${orientation}.upstream_rules` non-empty), trace every atomic clause in Phase 3 (`Upstream Rule Coverage`) and Phase 4 (`Test Scenarios`); skip completely for standalone projects without `business-memory` |
| **Harness Isolation** | PROHIBITED: read, create, or modify any file under `docs/harness-history/` |
| **Spec Isolation** | PROHIBITED: read, create, or modify any file under `docs/specs/` except documents produced by Phases 1–4 of this skill |

</rules>
