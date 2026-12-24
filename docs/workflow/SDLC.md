# 🔄 Agentic SDLC: Upstream & Downstream Orchestration

Use `run-upstream` to prepare business scope and `run-downstream` to prepare and coordinate interactive technical delivery. The operator starts each workflow explicitly. `autonomous-orchestrator` remains available separately as a standalone skill.

## 1. End-to-End SDLC Flow

```mermaid
flowchart TD
    U["Upstream records handoff"] --> O["Operator invokes downstream"]
    I["Operator requests independent work"] --> B["Validate checkouts and local links"]
    O --> B
    B --> G{"Eligible handoff or authorized independent scope?"}
    G -->|No| H["Report gaps or blockers"]
    H -->|Incomplete upstream| J{"Operator decision"}
    J -->|Accept risks and authorize scope| A
    J -->|Return to upstream| P["End downstream and show upstream invocation"]
    G -->|Yes| A["01 Analysis: Technical Discovery (Quick Check / Focus / Level 2)"]
    A --> AG["Exit Gate: ARCHITECTURE.md approved (via business-memory) or local"]
    AG --> L["Recommend path (app vs. infra/platform)"]
    L --> S{"02 Execution: Operator choice"}
    S -->|Infra / Platform| V["developer-devops (plan/smoke/rollback)"]
    S -->|Refined app| R["Pre-dev scope-refinement (003/004 + UX)"]
    R --> D["Interactive TDD per project"]
    S -->|Direct app fast-path| D
    V --> Q["Review & QA (per service, 0.70 individual)"]
    D --> Q
    Q --> T["03 Testing (Stage A: TEST-PLAN.md via business-memory → Stage B: Sub-agents)"]
    T -->|Bug / fail| D
    T --> E["04 Reconciliation (04-architecture/ & docs/adr/)"]
```

## 2. Upstream Orchestration (`run-upstream`)

`run-upstream` orchestrates collaborative, resumable product discovery inspired by **Lean Inception**. It coordinates `business-memory`, `pbb-design`, and `ui-prototype` without creating parallel upstream state files (`docs/upstream/`, `UPSTREAM-STATE.json`, etc. are strictly prohibited).

### Invoke

```text
/harness-kit:run-upstream
```

### Phases (`00`–`09`)

| Phase | Milestone | Purpose | Primary Skills |
| --- | --- | --- | --- |
| `00 — Bootstrap` | `M00` | Resolve repositories, write permissions, active vs. new `change:<id>`, scope, mode, and baseline. | `run-upstream` + `business-memory` |
| `01 — Discovery` | `M01` | Frame problem, AS-IS/TO-BE context, evidence, goals, constraints, and hypotheses. | `run-upstream` + `pbb-design` |
| `02 — Vision` | `M02` | Define product vision and `Is / Is Not / Does / Does Not` boundaries. | `run-upstream` + `business-memory` |
| `03 — Personas` | `M03` | Identify actors, responsibilities, current/desired activities, and journeys. | `pbb-design` |
| `04 — Design` | `M04` | Elaborate functionalities, PBIs (`PBB-Contract: 2`), atomic rules, and acceptance criteria. | `pbb-design` |
| `05 — Assessment` | `M05` | Evaluate relative value, effort, and Business/UX/Technical uncertainties. | `run-upstream` |
| `06 — Sequencing` | `M06` | Prioritize backlog into MVP and roadmap waves (`Selected` vs. `Deferred` PBIs). | `run-upstream` + `business-memory` |
| `07 — Prototyping` | `M07` | Assess prototype need (or waiver), generate/read prototype, and persist self-contained deliverable. | `pbb-design` + `ui-prototype` |
| `08 — Synthesis` | `M08` | Synthesize vision/MVP outcomes, metrics, risks, and audit traceability. | `run-upstream` + `business-memory` |
| `09 — Handoff` | `M09` | Reconcile baseline fingerprints, verify artifact availability, and record authorized target. | `run-upstream` + `business-memory` |

### Facilitation & State Persistence

- **Single Source of State:** Phase progress is recorded in `## UPSTREAM CHECKPOINT` inside `<business-root>/00-project-status/changes/<change-id>.md` using optimistic concurrency (`memory_graph.py --write --expect <id>=<fingerprint>`).
- **Interaction Policy:** Interactive mode (default) asks **one material question at a time** with grounded domain context and a recommended option. Autonomous mode (explicitly requested) records unapproved suggestions as `hypothesis` / `Provisional model assumption` and never self-approves business rules.
- **Handoff:** Phase 09 closes upstream and prepares the selected scope for `run-downstream`. In interactive sessions, the operator can start downstream separately now or later. Downstream evaluates readiness and helps select a delivery route. See the [handoff contract](../../skills/run-upstream/references/handoff-contract.md#destination-gate-matrix) for authorization and standalone targets.

### Methodological Foundations

`run-upstream` is inspired by Lean Inception. It guides a team through product discovery, vision, personas, journeys, functionality, assessment, sequencing, MVP synthesis, and handoff. The phases adapt these practices to a resumable workflow with explicit evidence, decisions, and authorization.

`pbb-design` complements this discovery flow with Product Backlog Building (PBB). It progressively expresses product intent, problems, expectations, personas, functionalities, and Product Backlog Items in a Markdown PBB Canvas. The PBB package can link supporting documents for journeys, rules, functionality details, decisions, source coverage, and prototypes when the scope warrants them.

Lean Inception helps align the product and the first valuable increment. PBB carries that understanding into an actionable, traceable backlog. Their relationship is collaborative rather than a strict one-to-one mapping between named activities.

`business-memory` provides persistent business and initiative knowledge across sessions and projects. During integrated upstream work, it owns the change record, semantic history, guarded publication, and the published PBB attachment. `pbb-design` prepares or revises the working Canvas from verified scope. `run-upstream` coordinates facilitation and phase progression.

After an authorized handoff, `run-downstream` uses the selected scope to coordinate technical refinement and delivery. Project Memory remains in each owning software project and supplies its technical architecture, code, and test context.

#### Conceptual Architecture of HarnessKit

```mermaid
flowchart TD
    LI["Lean Inception practices"] --> RU["run-upstream"]
    PBB["Product Backlog Building"] --> PD["pbb-design"]
    RU <--> BM["business-memory"]
    RU --> PD
    PD --> CAN["PBB.md and linked documents"]
    BM <--> CAN
    BM --> AUTH["Authorized handoff"]
    AUTH --> RD["run-downstream"]
    RD <--> PM["Project Memory in each project"]
    RD --> DEV["Technical refinement and delivery"]
```

The diagram shows the main responsibilities and handoff. It is a conceptual view. Phase routing, persistence rules, and publication gates remain defined by the linked skills.

---

## 3. Downstream Orchestration (`run-downstream`)

Invoke `/harness-kit:run-downstream` with a `change:<id>` (or change file) for linked work. If invoked with a text/scope and no `change:<id>`, `run-downstream` asks once: **(a) follow `run-upstream` *(Recommended)*** (executes `run-upstream` directly on acceptance, including automatic Business Memory setup and `change:<id>` creation), or **(b) continue directly in `run-downstream`** (automatically runs `business-memory` `setup` if missing, anchors the scope under `02-processes/<scope>/`, and automatically syncs the delivered process, validated `PASS` tests in `03-product/testing/<scope>.md`, and project status at closeout).

1. Resolve the Business Memory and relevant project IDs. A checkout can provide a discovery hint through its local cache. Verify the paths and authorization before use.
2. Configure the local workspace. When links are missing or incomplete, `local-memory` saves and checks both directions if authorized. This setup can finish while the handoff is pending.
3. For linked work, verify the handoff, reviewed revision and selected PBIs. If upstream is incomplete, the operator can accept the disclosed risks and authorize a defined scope or return to upstream. See the [incomplete upstream decision](../../skills/run-downstream/references/bootstrap.md#incomplete-upstream-decision).
4. Reuse approved business decisions and shared constraints. Check each project's architecture, code and tests, then verify shared contracts across projects. New services may need stack and test decisions. Existing modules can inherit conventions and skip the interview. Ask only about unresolved structural choices. Record approved plans through `project-memory` when authorized. Refinement handles tactical design and scenarios.
5. Compare **Refined** (default — interactive `scope-refinement` then TDD) and **Direct** (fast-path TDD for simple, localized work with settled tactical design). Explain the benefits, risks, relative token cost and any missing prerequisites. Wait for the operator's choice unless resuming a verified decision.
6. Run interactive TDD (`tdd-orchestrator`), then apply **Review & QA** (`the-grumpy-tech-lead` + `adversarial-qa` — mandatory for complex, multi-project, contract/API/schema, security-sensitive or high-rollback changes; optional for simple localized `Direct` changes).
7. Reconcile results against acceptance criteria, automatically sync verified delivery status to Business Memory (for linked active changes via `business-memory`), and report any pending evidence. Structural consolidation (`04-architecture/`, `01`–`05`, `archive`), deployment and Git writes remain separately authorized or out of scope.

At each phase boundary, [record the result and next action](../../skills/run-downstream/references/phase-records.md). For verified active linked changes, `run-downstream` automatically syncs the phase summary and working attachments through `business-memory` ([linked memory sync](../../skills/run-downstream/references/phase-records.md#linked-memory-sync)). A Refined delivery prepares or verifies its specifications (`001`–`004`, including cross-project integration contracts when `> 1` project) in Analysis and may pause there for another operator to resume. Execution uses the accepted specifications, and Reconciliation compares observed results with the plan.

Downstream reports progress through Preparation, Analysis, Execution and Reconciliation. For decisions, it explains the recommended option and its consequences. For blocked work, it identifies the affected scope and the next recovery step. See [participant messages](../../skills/run-downstream/templates/participant-messages.md) and [workflow responsibilities](../../skills/shared/workflow-boundaries.md).

### Standalone `autonomous-orchestrator`

`autonomous-orchestrator` is no longer a route of `run-downstream`; it remains available standalone for unattended execution owning `docs/product/`, its phase state and review retries.

### Agent Delegation Map

| Phase | Work | Skill | Assigned Agent |
| --- | --- | --- | --- |
| `PHASE A` | Domain & tactical planning | `scope-refinement` | `software-architect` |
| `PHASE B` | Test-first implementation | `tdd-orchestrator` | `developer-backend` / `frontend` / `qa` / `devops` |
| `PHASE B` | Unexpected failure diagnosis | Root-cause analysis | `developer-debugging` (diagnostic only) |
| `PHASE C` | Systemic technical review | `the-grumpy-tech-lead` | `harness-tech-lead` |
| `PHASE C` | Adversarial validation | `adversarial-qa` | `harness-qa` |
| `PHASE E` | Episode learning review | `project-dreaming` | `software-architect` |
| `PHASE E` | Technical memory sync | `project-memory` | `software-architect` |

### Phase Execution & Product State Machine

1. **BOOTSTRAP:** Initializes `BACKLOG.md`, `DEVELOPMENT-STATE.md`, `DECISIONS.md`, and `BOOTSTRAP-CONFIG.json` (default `scoreThresholdTL = 0.70`, `scoreThresholdAdv = 0.70`, `maxReworks = 2`).
2. **PHASE A (PLANNING):** Marks feature `IN_PROGRESS`, runs `scope-refinement` to generate `docs/specs/{domain}/001-*` through `004-*-test-scenarios.md`, and extracts ordered task JSON into `DEVELOPMENT-STATE.md`.
3. **PHASE B (DEVELOPMENT):** Delegates pending tasks to `tdd-orchestrator` (`RED → GREEN → REFACTOR`), generating `TDD-OUTPUT.json`. Unexpected test failures route to `developer-debugging` before fix attempts.
4. **PHASE C (REVIEW):** Runs `the-grumpy-tech-lead` (`TL.json`) and `adversarial-qa` (`QA.json`) in parallel. HIGH/CRITICAL vulnerabilities or crashes fail the gate regardless of score.
   - `PASS` → Persist `COMPLETED`
   - `RETRY` (budget remaining) → Log to `REWORK-LOG.md`, reset tasks, return to Phase B
   - `BLOCK` (budget exhausted + crash/HIGH/CRITICAL) → Persist `BLOCKED`
   - `FAIL` (budget exhausted, no crash/critical) → Persist `FAILED`
5. **PHASE D (STATE CHECK):** Cascades `BLOCKED` to dependent features (never cascades `FAILED`) and selects the next executable feature.
6. **PHASE E (MEMORY) & DEPLOY:** Runs `project-dreaming` per accepted feature, synchronizes `project-memory` once, executes `DEPLOY` only if authorized, and supports syncing verified `change:<id>` progress back to `business-memory`.

---

## 4. TDD Orchestrator (`tdd-orchestrator`): Quality Gate & Memory Bridge

`tdd-orchestrator` implements the direct and refined routes and handles Phase B of the complete route. Developers can also invoke it directly in interactive mode for bounded tasks. It enforces the **Iron Law of TDD: no production code without a failing test first**.

### Development & Quality Cycle

1. **RED (Test First):** Translates `004-*-test-scenarios.md` (autonomous mode) or acceptance criteria (interactive mode) into executable tests, and verifies that each new test fails for the expected reason before any production code is written.
2. **GREEN (Minimal Implementation):** Writes the smallest production change needed to make the failing tests pass.
3. **REFACTOR (Structural Quality):** Removes duplication and improves design while keeping the entire suite green and respecting architectural boundaries.
4. **Auto-Debugging Gate:** If tests fail unexpectedly, routes diagnosis to `developer-debugging` (evidence-driven root-cause analysis / 5 Whys) before attempting a fix.
5. **Final Validation:** Executes targeted and regression test suites and emits `docs/specs/{domain}/TDD-OUTPUT.json` with verified execution evidence for `PHASE C` (`the-grumpy-tech-lead` + `adversarial-qa`).

### How `tdd-orchestrator` Connects to Memory

| Memory Layer | Direction | What `tdd-orchestrator` Consumes or Produces |
| --- | --- | --- |
| **Long-Term (`project-memory`)** | **Reads** | Routes through `docs/.digest.md` and `docs/.graph.json` to load `docs/adr/ARCHITECTURE.md`, `docs/adr/TESTS.md` (test commands & conventions), feature routes (exact `code_files` / `test_files`), and validated **`## RED guidance`** before writing tests. |
| **Short-Term (`scope-refinement` & `docs/product/`)** | **Reads & Writes** | Consumes `003-*-tactical-design.md`, `004-*-test-scenarios.md`, and `REWORK-LOG.md` (on Phase C `RETRY`); writes `TDD-OUTPUT.json` for review gates. |
| **Long-Term (`project-dreaming` & `project-memory`)** | **Feeds** | Supplies verified test outputs and episode evidence so `project-dreaming` can propose hypotheses and `project-memory` can update feature routes. |

---

## 5. Graph Routing in the SDLC

Graphs index canonical documents for selective retrieval. Runtime state stays with the owning orchestrator.

| Component | Where it lives | When to use it |
| --- | --- | --- |
| **Macro Graph** | `<business-root>/.graph.json` | Locate shared domain records, active changes, projects, and Scope Graphs. |
| **Scope Graph** | `<business-root>/02-processes/<scope>/.graph.json` | Find records and reading policies for a business scope. Locate pending, in-progress, and archived changes. |
| **Initiative Graph** | `<business-root>/00-project-status/.graph.json` | Look up explicit document links and persisted prototypes for an active change, or find active changes linked to a document or prototype. Use `--retrieve --change` to resume and reconcile live state. |
| **Project Federation** | `<business-root>/00-project-status/projects/*.md` and optional checkout mappings in the `.local-memory.toml` user cache. Project-to-project relations live in `related_projects`. | Follow a linked `project:*` to the authorized service checkout or connector when implementation, verification, or sync needs technical evidence. |
| **Project Memory Graph** | `<project-root>/docs/.graph.json` | Locate project ADRs, business documents, feature documents, and related projects. Follow a feature document's embedded routes to exact source and test files. |

See the [Business Memory index contract](../../skills/business-memory/references/INDEX-RULES.md) for the persisted schemas and CLI lookup modes.

> [!IMPORTANT]
> **Hard Graph Invariant:** Never hand-edit `.graph.json` files or replace graph retrieval with `rglob`, `ls -R`, or `Get-ChildItem -Recurse`. Business graphs are managed deterministically by `skills/business-memory/scripts/memory_graph.py`; project graphs are managed by `skills/project-memory/scripts/generate_docs_graph.py`.

---

## 6. Human-in-the-Loop, Control & Recovery

### Human-in-the-Loop (HITL) Model

Harness Kit treats **AI as proposer and executor, and the human as decision owner**. No workflow silently approves business rules, promotes drafts into living memory, starts the next phase, runs destructive/mutating runtime tests, or hides unresolved risk behind a `PASS`.

Each phase follows a symmetric **Definition of Ready → Execution → Closing Handoff** cycle, pausing for explicit human confirmation at every boundary:

| Boundary | What the human decides / approves | Audit record |
| --- | --- | --- |
| **`run-upstream` (`M00`–`M09`)** | Business rules, scope (`Selected` vs. `Deferred` PBIs), UX prototype review, and explicit handoff authorization to `run-downstream`. | `## UPSTREAM CHECKPOINT`, `## INTERVIEW`, `00-project-status/pbb/` |
| **`01 Analysis` (Technical Discovery)** | Focus choice (`Architecture & Platform`, `App & Integrations`, or `Both`), macro decisions (`TDxx`), Exit Gate approval, optional `business-memory consolidate` into `04-architecture/`, path choice (`Refined` vs. `Direct`), and starting `02 Execution` now or pausing. | `00-project-status/architecture/<change-id>/ARCHITECTURE.md` (or local) |
| **`02 Execution` (Spec, Dev & Code Review)** | Development authority, optional pre-dev `scope-refinement` (`003`/`004` + UX), remediation of `Needs Fix` / `BLOCKED` findings (AI fixes, manual fix, or explicit risk acceptance), and starting `03 Testing` now or pausing. | `docs/product/downstream/<slice-id>.md`, `DECISIONS.md` |
| **`03 Testing` (Stage A & B)** | Approval of `TEST-PLAN.md` (`TC01…`), permission to start servers / hit targets / run mutating checks, handling failed `TCxx` (fix via TDD/DevOps, manual fix, or explicit risk acceptance), and starting `04 Reconciliation` now or pausing. On approval, `phase-summary` sync and promotion of validated `PASS` scenarios into `03-product/testing/<scope>.md` run automatically via `business-memory`. | `00-project-status/testing/<change-id>/TEST-PLAN.md` (`## Run history`), `03-product/testing/<scope>.md` |
| **`04 Reconciliation` & Memory** | Automatic `delivery sync` into `changes/<id>.md` via `business-memory`; explicit decisions only for pending structural consolidations (`04-architecture/`, `01`–`05`), `project-memory` updates, deployment, and archival. Git commit/push stays outside the workflow. | `changes/<id>.md` (`## DELIVERY PROGRESS`, `## EVIDENCE`), `DECISIONS.md` |

- **Sovereign Risk Acceptance:** The human may always override a blocking Review or Testing finding after seeing its exact location, trigger, impact and suggested fix. The workflow records it explicitly as **`Proceeded with accepted risk`** (never disguised as `PASS`).
- **No Silent Loops:** Finding defects or gaps returns control to the human with targeted options instead of entering unattended rework loops.
- **Cross-Session Handoffs & Transversal Closeout:** Every phase (`01`, `02`, `03`) closes with a shared reconciliation checklist (`closeout.md`) that saves the phase record, automatically syncs `business-memory` (`phase-summary` and, on approved `03 Testing`, validated `PASS` promotion to `03-product/testing/<scope>.md`) for linked active changes, prompts explicitly for any structural `consolidate` (`04-architecture/`, `01`–`05`, `archive`), and asks whether to proceed or pause so a different role or person can resume in a new session without repeating settled decisions. In `00 Preparation`, `run-downstream` suggests a dedicated Git branch when a software repo is on a protected branch; Git commit and push remain outside the workflow for now.

### Control, Recovery & Safety Properties

- **Emergency Brake (`Ctrl+C`):** Interrupt any drifting autonomous run immediately.
- **Hot-Interception:** Pause, edit `BACKLOG.md` or `BOOTSTRAP-CONFIG.json`, and `resume` from the persisted `currentPhase` and `activeFeatureId`.
- **State-Before-Delegation:** On the standalone `autonomous-orchestrator`, state is persisted before delegation.
- **Evidence-Bound Gates:** Review verdicts (`TL.json`, `QA.json`) must match the active feature and domain; deployment never runs without explicit repository and user authorization.

---

## 7. SDLC Guardrails

Every agentic step in the SDLC is bounded by deterministic guardrails that prevent context drift, unauthorized decisions, and unverified code:

| Layer | Guardrail | Enforced By |
| --- | --- | --- |
| **Context & Graph Routing** | Start with `.digest.md`. Use the targeted Business Memory retrieval command or the Project Memory Graph, then follow relevant records and federation pointers. Avoid recursive scans and manual graph edits. | `AGENTS.md`, `business-memory`, `project-memory` |
| **Upstream Discovery (`run-upstream`)** | **Single state & authority separation:** Persist state only in `## UPSTREAM CHECKPOINT` (no `docs/upstream/` or `UPSTREAM-STATE.json`). Model suggestions stay `hypothesis` / `Provisional model assumption` until human approval. `M09` blocks `Handoff: completed` on `conflict_blocked`, `stale`/`blocked` phases, or unreconciled baselines. | `run-upstream`, `pbb-design`, `memory_graph.py --expect` |
| **Downstream intake & phases (`run-downstream`)** | Verify destination authorization, handoff eligibility, Technical Discovery (`00-project-status/architecture/<id>/ARCHITECTURE.md`), path choice (`Refined` `003`/`004`+UX vs. `Direct` vs. `infra/platform`), human-gated `03 Testing` (`00-project-status/testing/<id>/TEST-PLAN.md` → `03-product/testing/<scope>.md`), and transversal closeout (`closeout.md`). Keep verified setup when intake blocks. | `run-downstream`, `local-memory`, `business-memory` |
| **Standalone `autonomous-orchestrator`** | Persist engine state before delegation. Propagate `BLOCKED` to dependent features. Require authorization for deployment and any Git write. | `autonomous-orchestrator` |
| **TDD & Diagnosis (`tdd-orchestrator`)** | **Iron Law of TDD & 5-Whys gate:** No production code without a verified failing test (`RED` first). Unexpected failures route to `developer-debugging` for root-cause diagnosis before fixes. | `tdd-orchestrator`, `developer-debugging` |
| **Review & QA Gates** | **Individual `0.70` threshold + documented risk acceptance:** `the-grumpy-tech-lead` and `adversarial-qa` evaluate each changed service individually (`>= 0.70` each, never averaged). Any `HIGH`/`CRITICAL` security defect or crash blocks by default; in interactive `run-downstream`, explicit human override is logged as `Proceeded with accepted risk` (never `PASS`). Standalone `autonomous-orchestrator` (`PHASE C`) and `qa-orchestrator` retain their automated gates. | `harness-tech-lead`, `harness-qa`, `qa-orchestrator` |
| **Memory & Learning Promotion** | **Evidence-grounded & human-gated:** `project-memory` enforces character budgets (`<= 5,000` LF chars for `.digest.md`, `<= 20,000` for canonical docs) and fails closed on overflow. `project-dreaming` hypotheses require paired `dream-evaluator` verification before publishing `## RED guidance`. `meta-harness` requires `>= 3` traces and explicit human approval before modifying active skills. | `project-memory`, `dream-evaluator`, `meta-harness` |
