---
name: dream-evaluator
description: Independently evaluate a named Project Dreaming hypothesis against a separate task and submit verified guidance to Project Memory. Invoke explicitly with the owning project and hypothesis ID.
---

# Dream Evaluator

Evaluate one named hypothesis revision in a session separate from the proposing episode (invoked by operator, TDD orchestrator, or autonomous Memory). Requires owning project + hypothesis ID; an external task is **optional** (Modes A–D run task-independently when omitted). Follow Stages 1–7 → 9 for new evaluations; enter Stage 8 only for counterevidence to published guidance. Load only the needed sections of [CONTRACTS.md](../project-dreaming/references/CONTRACTS.md) (`Hypothesis record`, `States and reconciliation`, and your Mode's output section). Load [PAIRED-EVALUATION.md](../project-dreaming/references/PAIRED-EVALUATION.md) **only for Mode A**.

## Invariants

- **Ownership:** Project Dreaming owns proposals/origins/revisions; Dream Evaluator owns attempts/decisions/receipts; Project Memory owns canonical doc edits.
- **State safety:** Recheck revision and disk contents before every mutation/transition; reconcile concurrent changes by ID; preserve prior origins, revisions, and attempts; use atomic writes and same-project moves.
- **Isolation & integrity:** Keep reserved checks and raw results outside both implementation arms. Never publish unevaluated/inconclusive revisions or invent missing evidence (report missing item + next trigger).
- **Paths:** Use project-relative paths only in records, evidence, handoffs, and reports; never persist machine-specific absolute paths.

## Stage 1 — Resolve & select mode

1. **Resolve record & memory:** Locate ID in `docs/harness-history/learning/{active,archived}/` (following aliases). Verify project, feature owner, revision, requirements, origins, prediction, refutation, `kind` (default `red-guidance`, or infer `memory-rule` / `feature-evolution` / `qa-scenario`), and `tags`. In parallel, check canonical Project Memory (`docs/adr/**`, `docs/.digest.md`, owning `docs/feature/**`) to see if the rule is already codified. Resolve any interrupted/superseded transition first.
2. **Route by state:**
   - Pending withdrawal → **Stage 8** (using persisted `## Outcome` handoff, even if canonical orientation was removed).
   - `in_evaluation` → resume frozen attempt at next unfinished stage (mark interrupted/incomparable before opening a new attempt).
   - `validated` → **Stage 7** using existing handoff (do not rerun).
   - Terminal (`published`, `codified`, `promoted_to_feature`, `qa_promoted`, `refuted`, `obsolete`) → **Stage 9** unless new revision or counterevidence (→ **Stage 8**).
   - `candidate` → select Mode below and enter **Stage 2**:

| `kind` | Mode | Load Reference | External Task? | Target Outcome |
|---|---|---|---|---|
| `red-guidance` | **A** (Paired TDD) | `PAIRED-EVALUATION.md`, `#project-memory-handoff` | Optional (synthesize if absent) | `published` / `refuted` |
| `memory-rule` (or already-codified rule) | **B** (Memory & Audit) | `#project-memory-handoff` (only if uncodified) | No | `codified` / `refuted` |
| `feature-evolution` | **C** (Gap & Proposal) | `#feature-evolution-proposal` | No | `promoted_to_feature` |
| `qa-scenario` | **D** (Runtime/E2E) | `#qa-scenario-artifact` | No | `qa_promoted` |

**<exit>** Canonical ID, revision, state, mode, and next stage identified (or missing prerequisite reported).

## Stage 2 — Build a Verification & Validation Plan (task-independent)

Prepare the concrete plan before consulting any results (if prerequisites are unavailable, keep pending with trigger):

- **Mode A (`red-guidance`):** Use supplied distinct task if applicable; otherwise synthesize a self-contained micro-task/fault-injection scenario scoped to the owning feature exercising `applies_when`, `prediction`, and `refutation`. Plan `>=1` in-scope + `>=1` boundary (`skip_when`) case, shared snapshot, primary check, tie process gain, and optional cost unit. Check shared instructions/examples for equivalent advice and leakage risks. *(If planning reveals an unbuilt capability is required, switch to Mode C and record why.)*
- **Mode B (`memory-rule`):** Plan (a) canonical Memory check (`docs/adr/**`, `.digest.md`, `docs/feature/**`), (b) codebase & sibling path audit for enforcement/gaps, and (c) cited + sibling test execution.
- **Mode C (`feature-evolution`):** Plan (a) gap check against `docs/business/intent.md`, `docs/feature/**`, and code confirming the safeguard/capability is absent, (b) risk/impact & `tags` classification, and (c) future acceptance/validation plan.
- **Mode D (`qa-scenario`):** Plan (a) target profile (`api|browser|cli|mcp|packaging|e2e`) and existing E2E/`hrns qa` coverage check, (b) runtime prerequisites (build, target readiness, isolated dir/tarball), and (c) positive + negative runtime assertions beyond unit tests.

**<exit>** Plan, mode, controls, snapshot, and criteria selected without reading results.

## Stage 3 — Freeze and record attempt

1. Assign evaluation ID; persist frozen revision, snapshot/digest, condition, action, exception, prediction, refutation, criteria, opaque task-set ID, and matched setup (spec rev, mode, model, effort, budget). Keep concrete prompts, fixtures, and reserved checks protected.
2. Recheck revision, set `in_evaluation`, preserve the freeze when later adding results, and confirm saved attempt + state are mutually consistent before dispatch (invalid/contradictory started attempt → mark interrupted/incomparable and start a new attempt).

**<exit>** Frozen attempt persisted and state is `in_evaluation`.

## Stage 4 — Execute Verification & Validation Plan

- **Modes B, C, D:** Run the frozen plan in an isolated read/check pass, isolated runtime copy, or sandboxed `hrns qa` / E2E run (keeping `docs/harness-history/` out of canonical edits). Record inspected code/doc locators, sibling findings, and command/runtime output.
- **Mode A (follow `PAIRED-EVALUATION.md`):**
  1. Stage isolated baseline & variant copies + fresh sessions (candidate added **only** in variant feature guidance; exclude learning/evaluator materials).
  2. Run reserved starting check in a separate copy before either arm starts; verify every reserved assertion against an AC and supported runtime interfaces (including browser globals for simulated browsers). Fix/replace invalid setup pre-launch (or mark target-failure comparison unavailable). If a check needs post-results repair, preserve original output + rationale, apply identical repair to both first artifacts, and adjust supported criteria (repaired replay cannot establish predeclared early detection).
  3. Delegate same task to both arms without disclosing assignment; require both to return first submission, RED evidence, and validation result and **stop before post-task Dreaming, Memory, or evaluator**. Discard contaminated/mismatched pairs.

**<exit>** Comparable first submissions/RED evidence (Mode A) or verified plan execution evidence (Modes B–D) collected.

## Stage 5 — Independently verify

- **Mode A (follow `PAIRED-EVALUATION.md`):** Independent verifier checks first submissions before rework (test selection, RED command/output, final behavior, scope, in-scope/boundary controls, duplicate/lost coverage, interactive vs. autonomous parity). Credit known-failure detection only on verified starting-snapshot RED; keep replays separate. Historical TDD runs alone cannot establish comparison.
- **Modes B, C, D:** Independently confirm cited file locators, command outputs, and coverage gaps without relying on unverified summaries.

**<exit>** Results, controls, and gaps independently verified or marked `unknown`.

## Stage 6 — Decide and persist outcome

Compare verified results to frozen criteria, recheck revision, and persist sanitized summary preserving prior attempts:

- **Validated (`red-guidance` or `memory-rule`):** Mode A confirms predicted gain on `>=1` distinct task, controls pass, and scope holds (tie requires predeclared observed process gain). Mode B confirms invariant holds and is uncodified (→ `codify_rule` in Stage 7).
- **Codified (`memory-rule`):** Mode B confirms invariant is **already** in canonical Project Memory + code/tests comply → record `codified_in` locators and proceed to Stage 7 (`codified`).
- **Promoted to Feature (`feature-evolution`):** Mode C confirms capability/safeguard is absent → proceed to Stage 7 (`promoted_to_feature`).
- **QA Promoted (`qa-scenario`):** Mode D confirms runtime/E2E/packaging boundary check → proceed to Stage 7 (`qa_promoted`).
- **Refuted:** In-scope counterexample or frozen refutation verified → archive as `refuted` with evidence.
- **Inconclusive:** Missing/incomparable required evidence → record gap + next trigger (or archive per state contract).

**<exit>** Decision, locators, controls, gaps, and trigger recorded; Stage 7 only for `validated`, `codified`, `promoted_to_feature`, or `qa_promoted`.

## Stage 7 — Publish, codify, or promote

1. **`codified` (already in memory):** Verify `codified_in` locators resolve in `docs/adr/**`, `.digest.md`, or `docs/feature/**`; record in frontmatter/`## Outcome`; move to `archived/<id>.md` (`status: codified`).
2. **`promoted_to_feature`:** Write `docs/harness-history/learning/proposals/<id>.md` per `#feature-evolution-proposal`; link in `## Outcome`; move to `archived/<id>.md` (`status: promoted_to_feature`).
3. **`qa_promoted`:** Write `docs/harness-history/learning/qa-scenarios/<id>.md` per `#qa-scenario-artifact` (or record verified E2E locator); link in `## Outcome`; move to `archived/<id>.md` (`status: qa_promoted`).
4. **`publish` (`red-guidance`) or `codify_rule` (uncodified `memory-rule`):**
   - Discard superseded requests; on retry reuse original handoff + ID. Atomically save handoff JSON under `docs/harness-history/learning/handoffs/<id>/r<revision>-<operation>.json` and record locator + retry trigger in `## Outcome` before dispatch (evidence outside harness history/`docs/product/`).
   - Invoke [Project Memory](../project-memory/SKILL.md). Verify receipt **and** actual canonical doc via `.graph.json`: `publish` requires single matching ID + deep equality with orientation + resolving sources; `codify_rule` requires rule/claim + locators in target ADR or `graph.knowledge`. Check prose for contradictions and record the actual comparison/checks before archiving as `published` (or `codified`), then delete the completed `handoffs/<id>/r<revision>-<operation>.json` file (and empty `<id>/` dir). On conflict/interruption, keep `validated`, handoff file, and retry trigger (never claim from receipt alone).

**<exit>** Outcome verified and archived, or pending with retry trigger.

## Stage 8 — Review counterevidence and withdraw

1. Verify changed requirement/contradiction against accessible sources and published ID/revision (resolving directly from canonical `docs/feature/*.md` `## RED guidance` if `archived/<id>.md` was already purged after review; on resume, load original handoff + verify canonical state).
2. Atomically save withdrawal handoff (`expected_published_revision`, reason, inspectable counterevidence) and record locator + retry trigger in `## Outcome` before dispatch; reuse payload on resume.
3. Invoke `project-memory`; verify receipt **and** canonical removal via feature route, recording reason and verified receipt, then delete the completed withdrawal handoff JSON. On conflict/interruption, keep pending withdrawal, handoff file, and trigger. Replacements require a newly evaluated revision.

**<exit>** Withdrawal verified, pending with trigger, or counterevidence insufficient.

## Stage 9 — Report

Report (project-relative paths only): `project`, `hypothesis_id`, `revision`, `evaluation_id` (if any), `mode` (`A|B|C|D`), `decision` + supporting locators, canonical outcome (`published|codified|promoted_to_feature|qa_promoted|withdrawn|pending`), and next action/trigger. Distinguish unevaluated `candidate` vs. `inconclusive`, and `validated` awaiting publication vs. verified `published`.
