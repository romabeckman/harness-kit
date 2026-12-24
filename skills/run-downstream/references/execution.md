# Execution: pre-dev spec, development and review

## 02 Dispatch

Apply the [verified choice](selection.md#015-obtain-and-preserve-the-choice) to the authorized slice. Announce the slice type (`app` or `infra/platform`), path (`Refined` or `Direct` for `app`), work to run, Review & QA policy, outstanding gates and next reporting point. Respect the validated workspace and protected Business Memory boundary through nested calls.

Pass each executor the reviewed scope, project roots, domain, per-project stack and architecture, test approach, applicable constraints, open tactical gaps and acceptance criteria. For linked work include change and selected PBI IDs, reviewed revision, retrieval evidence, approved answers, rule IDs with exceptions, boundaries and applicable UX sources. Preserve exclusions and provenance. Reuse verified decisions as inputs. Do not relabel the original handoff target.

| Path / slice | Required inputs and execution |
|---|---|
| Refined (`app`) | **Step 1 — Pre-dev specification:** run [`scope-refinement`](../../scope-refinement/SKILL.md) in **interactive mode** for **the `app` projects of this slice only** (never `infra/platform`). When `Technical Discovery` / `ARCHITECTURE.md` already covers macro context, **request `003`/`004` only (skip Phases 1–2)** plus applicable `frontend-ux-traceability.md`. Save under `<stateRoot>/docs/specs/${domain}/` (entry workspace root, never inside Business Memory), passing the resolved Technical Discovery summary (do not re-ask settled items) and any `business-memory` context (`vision_guardrails`, `upstream_rules`, `ux_baseline`, `change:<id>`, `pbb:<id>:PBIxx`). Reuse a matching verified set on resume. **Step 2 — Verify & develop:** verify `003`/`004` (and UX traceability when frontend is in scope) against boundary contracts and acceptance criteria, then invoke [interactive TDD](../../tdd-orchestrator/references/INTERACTIVE.md) per `app` project. Hold TDD if a required spec artifact or decision is missing or conflicted. |
| Direct (`app`) | Fast-path for simple, isolated scope where Quick Check cleared macro triggers, tactical design is settled and verification is clear. Skip `scope-refinement` and invoke [interactive TDD](../../tdd-orchestrator/references/INTERACTIVE.md) per `app` project with the reviewed requirement and verification method. |
| Infra / Platform (`infra/platform`) | Require the verified [Technical Discovery](architecture.md#013-technical-discovery-mandatory-proportional) summary (topology, security/IAM, NFRs, rollout/rollback). Skip `scope-refinement`; delegate to `developer-devops` for IaC, manifests, Gateway/Ingress, CI/CD or observability changes; verify with dry-run/plan/policy checks, smoke tests and rollback readiness instead of domain TDD. |

Follow [TDD completion](../../tdd-orchestrator/SKILL.md) for `app` paths and observed verification evidence for `infra/platform` slices, then apply [Review & QA](#review-and-qa). Deployment requires its own authority. On changed prerequisites or a requested path switch, return to [selection](selection.md).

## Review and QA

Apply the [Review and QA gates](review.md) per changed service or project (`the-grumpy-tech-lead` **Code Review** + `adversarial-qa` in interactive Markdown mode, individual `0.70` threshold; `CRITICAL`/`HIGH`/crash block by default unless explicitly overridden by the operator with recorded risk acceptance). Mandatory for complex, multi-project, `infra/platform`, contract/API/schema, security-sensitive or high-rollback changes; optional for simple, localized `Direct` changes.

When `02 Execution` closes, save the phase record (and request `phase-summary` sync via `business-memory` when linked and authorized) and ask the operator once: **start `03 Testing` now, or stop here so another person/session can resume directly at `03 Testing`?** Wait for the answer.

## Reconciliation

1. Compare actual tests, reviews and implementation evidence against each acceptance criterion. For an integrated feature, require evidence across projects and the shared integration. Keep missing results pending. Preserve revision and project identity per result.
2. Verify technical memory from the executor or request an authorized `project-memory` update for independently verified work. Avoid duplicate updates.
3. For a verified Business Memory origin, apply [delivery feedback](#delivery-feedback) on both paths, including early exits. For independent scope, report technical results.
4. Return **Scope**, **Execution and evidence**, **Memory and deployment**, and **Pending actions**. Include the selected path, evidence of any required or waived reviews, **any explicitly accepted `CRITICAL`/`HIGH`/material risks (finding, severity, location, trigger, rationale and operator authority)**, partial work, sync status and any session-only decision line.

## Delivery feedback

For each COMPLETED, BLOCKED or FAILED feature, record the outcome in the validated technical state root's `docs/product/DECISIONS.md` even when sync is pending. Reuse matching executor entries. Include feature ID, change ID, applicable PBI IDs, project, revision or local locator, validation evidence or blocker, **any accepted `CRITICAL`/`HIGH`/material findings (ID/type, severity, location, impact, operator rationale and authority — never disguised as `PASS`)**, deployment status and available deployment locator. If local writing is unavailable or unauthorized, return the unsaved entry under **Pending actions**.

For the verified result, only under separate delivery sync authority, request the [delivery checkpoint](../../business-memory/references/STATE-RULES.md#sync-and-slice-continuity), including any accepted `CRITICAL`/`HIGH`/material risks so they remain visible on the `change` (and `00-project-status/risks.md` / `ARCHITECTURE.md` when authorized). Mark sync verified only with evidence. Otherwise retain pending status and the next action in the local entry and closeout.
