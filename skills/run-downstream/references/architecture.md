# Technical Discovery and project architecture

## 01.1 Recover applicable decisions

Work per authorized project and affected component. Reuse verified context from Preparation.

1. Identify explicit operator decisions and the requested boundary. For linked work follow applicable Business Memory guardrails (`01-business/strategy/`, `01-business/glossary/`), canonical domain models (`04-architecture/domain-model/`), and shared exchange contracts (`04-architecture/contracts/{apis,events,data}/`), then the change, Lean Inception synthesis, assessment, selected PBB items and reviewed prototype sources. Keep the revision, decision IDs, approved Qxx answers, atomic rules, exceptions, exclusions, dependencies and acceptance evidence. Flag `missing` or `conflict` on shared entities, attributes, enums, PII/LGPD classification, data owners, or exchange contracts. Preserve unknowns and proposals.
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
| New project or empty checkout | Establish purpose, runtime, stack, macro boundaries and a feasible test approach. Defer internal code architecture (pattern, folder structure, layer rules and coding conventions) to [02 Design](design.md). Distinguish planned commands from verified ones. |
| New service or function | Apply shared platform constraints and integration contracts. Verify ownership and deployment boundaries. Treat sibling conventions as examples unless binding. |
| Existing module, feature or correction | Inherit the owning project's applicable decisions. For undocumented projects inspect current code and tests first. Skip the interview when evidence suffices. |
| Architecture change | Identify the current decision, affected consumers, migration and rollback impact. Resolve authority for exceptions before replacing an approved decision. |
| Multiple projects | Resolve each baseline separately. Check shared contracts, compatibility, failure behavior and integrated acceptance once across affected projects. |

Consider only applicable choices. Check architecture pattern, dependencies, storage, communication, security, performance, observability, infrastructure, UI state and design system, test framework and verification commands where they change implementation or risk.

- Reopen a settled decision only for changed scope, new material evidence or conflict. For unresolved business behavior, priority or UX approval, apply [workflow boundaries](../../shared/workflow-boundaries.md). Preserve independent work.
- Resolve macro and stack choices needed to establish project boundaries. Ask one high-impact question at a time using [architecture decisions](../templates/architecture-decisions.md). Hold affected work when required evidence or operator approval is missing.
- Leave internal code architecture (Clean/Hexagonal/Onion/Layered/DDD/FSD, folder tree, layer boundaries, DI/error/testing conventions and planned `docs/adr/ARCHITECTURE.md`), tactical decomposition, aggregates, adapters, detailed transaction design, ordered tasks and scenario generation to [02 Design](design.md). Do not generate `001`–`004` here.
- With approval and write authority, persist macro single-project decisions via [project-memory](../../project-memory/SKILL.md) (or consolidate them together with internal code design in [02 Design](design.md#023-persist-planned-project-architecture-baseline)). Preserve planned versus observed status. Verify the returned ADR and index references. Otherwise keep decisions in session context and report outstanding persistence. Never create another architecture store.

## 01.3 Technical Discovery (mandatory, proportional)

ALWAYS run Level 1 before closing `01 Analysis`. Run Level 2 ONLY when at least one trigger fires, keeping trivial changes low-cost.

### Level 1 — Quick Check (always)

| Domain | Trigger fires when the change touches or introduces |
| --- | --- |
| Edge & network | API Gateway / Ingress / Gateway API, load balancing, WAF/rate limit, CDN, VPC/egress, DNS or TLS/mTLS |
| Data & scale | New DB/cache/broker, schema or tenancy boundary, connection pooling, sharding/replicas, peak-load targets, HA/DR or RPO/RTO |
| Data model & API contracts | New or modified canonical entities, attributes, enums, PII/LGPD fields, or shared API/event/data exchange contracts |
| Security & identity | Auth/JWT/IdP flow, IAM/Workload Identity, secrets rotation, LGPD/PCI/sensitive data boundary or trust-zone change |
| Messaging & resilience | Async topics/queues, outbox, DLQ/replay, ordering, idempotency, timeouts, circuit breakers, fallback or degraded mode |
| Platform & ops | GKE/Kubernetes workloads, HPA/autoscaling, probes/PDB, CI/CD, canary/rollback, observability/SLOs or FinOps limits |
| Cross-project | New service/BFF/repo, shared API/event contract change, or multi-repo runtime dependency |

- **No trigger fires:** Record one concise note (`Quick Check: no macro triggers fired`) with verified reuse from `01.1`/`01.2` and close `01 Analysis` for [02 Design](design.md).
- **Any trigger fires:** Present the triggered domains and **offer the operator a focus choice with a grounded recommendation** (do NOT force infra/platform questioning without confirmation):
  - **A. Architecture & Platform** — run `Level 2` focused on macro topology, edge/network, Kubernetes, data/scale, security/IAM, CI/CD, observability, FinOps and rollout/rollback. *(Naturally recommend when memory/`04-architecture/`/`docs/adr/` is empty, greenfield, or baseline platform is missing.)*
  - **B. App & Integrations** — defer infra/platform discussion (record existing/assumed platform and deferred concerns as **explicit settled scope boundaries** — never treat deferred items as unresolved blockers in `02 Design` path selection) and move to cross-project app/data/API contracts (REQUIRED: populate `## Data & API Dictionary (Delta)` in staging `ARCHITECTURE.md` whenever the `Data model & API contracts` trigger fired) and [02 Design](design.md). *(Naturally recommend for ongoing projects whose infrastructure is already established, MVP waves deferring infra, or when only data model/API contract triggers fire.)*
  - **C. Both (Macro first, then App)** — run `Level 2`, then move into [02 Design](design.md) and `infra/platform` slices. *(Naturally recommend for large new multi-service + platform changes.)*
  Ask once and WAIT for the operator's choice before running `Level 2`. Honour explicit overrides and record any deferred infra/platform assumptions explicitly.

### Level 2 — Full Macro Discovery (triggered)

1. **Resolve where macro architecture & `## Technical Interview` persist (SSOT — never duplicate):**
   - **Existing `change:<id>`:** Persist through **`business-memory`** in `00-project-status/architecture/<change-id>/ARCHITECTURE.md` (status `draft → in_review → approved → consolidated | superseded`) and link it from `## DOWNSTREAM PHASE SUMMARY` automatically under [linked memory sync](phase-records.md#linked-memory-sync). Never write into Business Memory directly.
   - **No `change:<id>`, but a Business Memory root is linked:** Ask once (one option per line) whether to **A.** create a minimal technical `change:<id>` via `business-memory` (then use `00-project-status/architecture/<change-id>/ARCHITECTURE.md` and `04-architecture/` promotion), or **B.** keep work independent and local. Never auto-create a `change`.
   - **No Business Memory / independent scope:** Store macro summary and `## Technical Interview` locally in `docs/product/downstream/<slice-id>.md` (or session-only when read-only); durable single-service decisions go to `docs/adr/` via `project-memory`.
2. Engage the `software-architect` perspective (plus `developer-devops` for infra, Kubernetes, gateway, IAM, CI/CD or observability choices). Seed and maintain the evolving `## Technical Interview` queue (`TD01`, `TD02`, …; preserve `deferred`, `unknown` or `retired` rows with reason) in the owning location resolved in step 1. Ask only decision-changing questions, one at a time, using [architecture decisions](../templates/architecture-decisions.md). Stop when no macro gap remains.
3. Produce a concise Macro Discovery summary covering every triggered domain:
   - **Topology (Mermaid):** runtime flow across entry, platform, services, data stores and external systems.
   - **Options & trade-offs:** 2–3 viable options for material structural choices (cost, lock-in, complexity, risk, recommended choice).
   - **Boundary contracts:** per-hop table (`Caller → Target`, protocol/route/event, payload/contract, auth/identity, error/timeout, data owner).
   - **Data & API Dictionary (Delta)** *(REQUIRED whenever the `Data model & API contracts` trigger fired — including under Focus B — so staging has structured inputs for `04-architecture/{domain-model,contracts}/`)*: new or modified canonical entities, attributes, logical types/formats, enums, PII/LGPD, owners (`project:*`), and shared exchange contracts aligned with [Business Memory area 04](../../business-memory/references/DOCUMENT-CONTRACT.md#area-specific-ownership-rules); defer service-local physical DBMS DDL and internal DTOs to [02 Design](design.md).
   - **NFRs & operations:** peak scale, pool/cache/HPA sizing assumptions, SLOs/telemetry/trace propagation, secret/IAM boundaries and FinOps ceiling.
   - **Rollout & rollback:** migration strategy (e.g., expand-and-contract), canary/smoke verification and rollback trigger.
   - **Slice split:** classify each deliverable slice as `app` (service/BFF/frontend) or `infra/platform` (IaC, manifests, gateway, CI/CD, alerts).
4. Run an optional interactive stress-test of the draft Macro Discovery summary with [`the-grumpy-tech-lead`](../../the-grumpy-tech-lead/SKILL.md) (**Design Stress-Test** focus, Markdown — no numeric score, no code-line requirement) to catch hidden production, security, scale or rollback blind spots before locking decisions (`in_review → approved`).
5. Upon operator approval of `ARCHITECTURE.md` in a writable linked session (`change:<id>`), automatically delegate promotion of approved cross-project decisions, canonical entities (`domain-model/`), shared exchange contracts (`contracts/{apis,events,data}/`), bounded contexts and topology into `04-architecture/` marked `[Planned: change:<id>]` via `business-memory consolidate` under [linked memory sync](phase-records.md#linked-memory-sync) (keep staging `ARCHITECTURE.md` at `Status: approved` until `05 Reconciliation` reconciles observed behavior and marks it `Status: consolidated` with links to canonical owners), and route project-local ADRs into `docs/adr/` via `project-memory`. In read-only or explicitly declined sessions, retain pending consolidation status and mark persistence pending.
6. Forward the resolved Technical Discovery summary (settled decisions, boundary contracts, explicitly deferred scope boundaries, exclusions, open tactical gaps and slice split) to [02 Design](design.md) so settled macro decisions are **not** re-asked.

### Technical Discovery Exit Gate

Before marking the discovery ready for handoff (`Status: approved` in `ARCHITECTURE.md` or local phase record) and advancing:

- [ ] No `TDxx` row remains in `asked` or `partial` (only `answered`, `deferred`, `unknown` or `retired`).
- [ ] Chosen focus (`Architecture & Platform`, `App & Integrations` or `Both`) is honoured; deferred infra/platform assumptions are explicit.
- [ ] Applicable deliverables are complete (topology, options/trade-offs, boundary contracts, NFRs/FinOps, rollout/rollback, `app` vs. `infra/platform` split).
- [ ] Human approval is recorded (`approved`; `consolidated` once durable decisions are promoted into `04-architecture/` via `business-memory`).
- [ ] Explicit handback states approved decisions, accepted gaps and the resume invocation if stopping before execution.

Proceed when the affected projects, macro decisions, constraints, explicitly deferred boundaries, slice split and feasible verification approach are clear enough to close `01 Analysis` and hand off to [02 Design](design.md).
