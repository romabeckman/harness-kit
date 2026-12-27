# Phase 04 — Functionalities and backlog

Apply the [phase contract](../phase-contract.md). Require an actor activity or capability with a desired result. Reuse supplied journeys, problems, expectations, obligations, policies and operational constraints.

1. Compare requested behavior with active rules and pending proposals. Identify contradictions before decomposition. Name each functionality as an action fulfilling a coherent persona objective. Link actors, problems, expectations, benefits and evidence.
2. Apply Steps Maps to each functionality. Map actor actions and results in usage order using existing journey steps. Challenge redundant steps, missing actions, alternatives and exceptions before deriving PBIs. Consolidate supported changes and keep unconfirmed ideas provisional. Account for each material step through a PBI, rule, acceptance check or explicit gap.
   - Identify states, transitions, recovery, rules and precedence, integrations, permissions and handoffs. Preserve relevant security, privacy, accessibility, performance, availability, reliability, audit, compliance, compatibility and recovery constraints without inventing targets or architecture.
3. Express each backlog item as an independently understandable observable result with its specific benefit. Split for independent outcomes, separately verifiable acceptance, distinct commercial priorities or a decision blocking only one valuable outcome. Keep indivisible results together. Never split solely by technical layer. Represent cross-cutting obligations as rules or acceptance criteria unless independently valuable and verifiable.
4. Give each known behavior testable acceptance criteria, including applicable exceptions and boundary conditions. Distinguish journey position from prerequisite outcomes. Use a null step for parallel or alternative actions. Identify external dependencies and unresolved decisions. Leave delivery ordering to the caller's sequencing request.
5. Classify each item as `ready_for_refinement` when central behavior, outcome, boundaries, rules, known acceptance and dependencies are sufficiently defined. Use `needs_clarification` when a material business decision controls the result. Missing commercial priority, complementary uncertainty, or technical/architecture/integration details owned by `run-downstream` MUST NOT set `needs_clarification`.

## Result

Return `functionality` content with `action`, `benefits`, `basis` and `pbi` content with `description`, `outcome`, `benefit`, `journey_step`, `dependencies`, `acceptance`, `readiness`, `origin` and `next_action`. Include applicable rules, conditions and exceptions with stable refs. Complete when each proposed result has a traceable need, coverage and readiness rationale or an explicit gap. Preserve retired origins on splits and merges.

In writable integrated product sessions, materialize/update `PBB.md` (`PBB-Contract: 2`) through `pbb-design` per [progressive PBB canvas](../memory-integration.md#progressive-pbb-canvas) before marking `04 — Design` `completed`. NEVER leave PBIs only in chat prose or `## INTERVIEW` with `PBB ID: none`.
