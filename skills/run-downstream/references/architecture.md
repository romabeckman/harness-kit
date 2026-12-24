# Technical Discovery and project architecture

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

## 01.3 Technical Discovery (mandatory, proportional)

ALWAYS run Level 1 before path selection. Run Level 2 ONLY when at least one trigger fires, keeping trivial changes low-cost.

### Level 1 — Quick Check (always)

| Domain | Trigger fires when the change touches or introduces |
| --- | --- |
| Edge & network | API Gateway / Ingress / Gateway API, load balancing, WAF/rate limit, CDN, VPC/egress, DNS or TLS/mTLS |
| Data & scale | New DB/cache/broker, schema or tenancy boundary, connection pooling, sharding/replicas, peak-load targets, HA/DR or RPO/RTO |
| Security & identity | Auth/JWT/IdP flow, IAM/Workload Identity, secrets rotation, LGPD/PCI/sensitive data boundary or trust-zone change |
| Messaging & resilience | Async topics/queues, outbox, DLQ/replay, ordering, idempotency, timeouts, circuit breakers, fallback or degraded mode |
| Platform & ops | GKE/Kubernetes workloads, HPA/autoscaling, probes/PDB, CI/CD, canary/rollback, observability/SLOs or FinOps limits |
| Cross-project | New service/BFF/repo, shared API/event contract change, or multi-repo runtime dependency |

- **No trigger fires:** Record one concise note (`Quick Check: no macro triggers fired`) with verified reuse from `01.1`/`01.2` and proceed to [path selection](selection.md) (`Direct` remains eligible).
- **Any trigger fires:** Execute Level 2 before path selection.

### Level 2 — Full Macro Discovery (triggered)

1. Engage the `software-architect` perspective (plus `developer-devops` for infra, Kubernetes, gateway, IAM, CI/CD or observability choices). Ask only decision-changing questions, one at a time, using [architecture decisions](../templates/architecture-decisions.md). Stop when no macro gap remains; preserve `defer` or `unknown` answers explicitly without inventing certainty.
2. Produce a concise Macro Discovery summary covering every triggered domain:
   - **Topology (Mermaid):** runtime flow across entry, platform, services, data stores and external systems.
   - **Options & trade-offs:** 2–3 viable options for material structural choices (cost, lock-in, complexity, risk, recommended choice).
   - **Boundary contracts:** per-hop table (`Caller → Target`, protocol/route/event, payload/contract, auth/identity, error/timeout, data owner).
   - **NFRs & operations:** peak scale, pool/cache/HPA sizing assumptions, SLOs/telemetry/trace propagation, secret/IAM boundaries and FinOps ceiling.
   - **Rollout & rollback:** migration strategy (e.g., expand-and-contract), canary/smoke verification and rollback trigger.
   - **Slice split:** classify each deliverable slice as `app` (service/BFF/frontend) or `infra/platform` (IaC, manifests, gateway, CI/CD, alerts).
3. Run an optional interactive stress-test of the draft Macro Discovery summary with [`the-grumpy-tech-lead`](../../the-grumpy-tech-lead/SKILL.md) (**Design Stress-Test** focus, Markdown — no numeric score, no code-line requirement) to catch hidden production, security, scale or rollback blind spots before locking decisions.
4. With explicit authority, consolidate cross-project/strategic decisions into `04-architecture/` via `business-memory` (`consolidate`) and project-local ADRs via `project-memory`. Otherwise retain them in the phase record/session and mark persistence pending.
5. Forward the resolved Technical Discovery summary (settled decisions, boundary contracts, exclusions, open tactical gaps and slice split) to [path selection](selection.md) and `scope-refinement` so settled macro decisions are **not** re-asked.

Proceed when the affected projects, macro decisions, constraints, boundaries, slice split and verification approach are clear enough to select execution paths.
