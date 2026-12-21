# Project architecture

## 01.1 Recover applicable decisions

Work per authorized project and affected component. Reuse verified context from Preparation.

1. Identify explicit operator decisions and the requested boundary. For linked work follow applicable Business Memory guardrails and shared contracts, then the change, Lean Inception synthesis, assessment, selected PBB items and reviewed prototype sources. Keep the revision, decision IDs, approved Qxx answers, atomic rules, exceptions, exclusions, dependencies and acceptance evidence. Preserve unknowns and proposals.
2. Read `docs/.digest.md`, then `docs/.graph.json` for one-hop routes. Read applicable `must_read` and matching optional documents. Use targeted `docs/adr/ARCHITECTURE.md`, `docs/adr/TESTS.md`, manifests, entrypoints, configuration, implementation and tests when detail is missing, stale or disputed. Missing optional documents never block or lower the assessment.
3. Compare evidence by scope, authority and revision. Record the decision, status, source and impact in working context. A working implementation establishes observed behavior. Check for conflicts with approved direction before adopting it.

| Status | Action |
|---|---|
| `confirmed` | Reuse the applicable approved decision. |
| `inherited` | Apply a verified governing constraint within its scope. |
| `observed` | Follow a consistent local convention where permitted. |
| `proposed` | Present the suggestion if a material choice remains open. |
| `missing` | Resolve the gap only when required for this delivery. |
| `conflict` | Cite both sources and impact. Hold the affected work for a decision by the responsible owner. |
| `not_applicable` | Skip. |
| `deferred` | Identify the tactical question and the refinement step that can safely resolve it. |

## 01.2 Establish the minimum project baseline

| Situation | Inspect or decide |
|---|---|
| New project or empty checkout | Establish purpose, runtime, stack, structure, boundaries and a feasible test approach. Distinguish planned commands from verified ones. |
| New service or function | Apply shared platform constraints and integration contracts. Verify ownership and deployment boundaries. Treat sibling conventions as examples unless binding. |
| Existing module, feature or correction | Inherit the owning project's applicable decisions. For undocumented projects inspect current code and tests first. Skip the interview when evidence suffices. |
| Architecture change | Identify the current decision, affected consumers, migration and rollback impact. Resolve authority for exceptions before replacing an approved decision. |
| Multiple projects | Resolve each baseline separately. Check shared contracts, compatibility, failure behavior and integrated acceptance once across affected projects. |

Consider only applicable choices. Check architecture pattern, dependencies, storage, communication, security, performance, observability, infrastructure, UI state and design system, test framework and verification commands where they change implementation or risk.

- Reopen a settled decision only for changed scope, new material evidence or conflict. For unresolved business behavior, priority or UX approval, apply [workflow boundaries](../../shared/workflow-boundaries.md). Preserve independent work.
- Resolve structural choices needed by every viable executor before selection. Ask one high-impact question at a time using [architecture decisions](../templates/architecture-decisions.md). In unattended mode use only granted decision authority. Return `BLOCKED` with missing evidence or decision when authority is insufficient.
- Leave tactical decomposition, aggregates, adapters, detailed transaction design, ordered tasks and scenario generation to refinement where needed. If any such gap requires refinement, exclude Direct. Do not generate 001–004 here.
- With approval and write authority, use [project-memory](../../project-memory/SKILL.md) for new or changed project decisions and test policy. Preserve planned versus observed status. Verify the returned ADR and index references. Otherwise keep decisions in session context and report outstanding persistence. Never create another architecture store.

Proceed when the affected projects, constraints, boundaries and verification approach are clear enough to compare routes. Pass the resolved baseline and remaining tactical gaps forward.
