# 🔄 Agentic SDLC: Upstream & Downstream Orchestration

HarnessKit structures the Software Development Lifecycle (SDLC) into two connected orchestration loops—**Upstream (`run-upstream`)** and **Downstream (`run-downstream`)**—governed by a three-tier **Graph Routing Architecture (Macro, Micro, Nano)** and a deterministic **Product State Machine**.

> [!TIP]
> For clear, bounded tasks, developers can invoke `tdd-orchestrator` directly using existing project memory. Use `run-upstream` when product discovery, business alignment, or PBB backlog design is needed, and `run-downstream` when executing a backlog autonomously end-to-end.

---

## 1. End-to-End SDLC Flow

```mermaid
flowchart TD
    subgraph UP["1 · UPSTREAM DISCOVERY (run-upstream)"]
        U0["00 Bootstrap (change:<id> + baseline)"] --> U1["01 Discovery & 02 Vision (Is / Is Not)"]
        U1 --> U2["03 Personas & 04 Design (pbb-design)"]
        U2 --> U3["05 Assessment & 06 Sequencing (MVP)"]
        U3 --> U4["07 Prototyping (ui-prototype) & 08 Synthesis"]
        U4 --> U5{"09 Authorized Handoff (M09)"}
    end

    subgraph DOWN["2 · DOWNSTREAM DELIVERY (run-downstream)"]
        D0["BOOTSTRAP (BACKLOG.md & Config)"] --> DA["PHASE A: PLANNING (scope-refinement DDD)"]
        DA --> DB["PHASE B: DEVELOPMENT (tdd-orchestrator)"]
        DB --> DC{"PHASE C: REVIEW (TL.json + QA.json)"}
        DC -- "RETRY (rework budget > 0)" --> DB
        DC -- "PASS / FAIL / BLOCK" --> DD["PHASE D: STATE CHECK"]
        DD -- "Executable feature remains" --> DA
        DD -- "Backlog finished" --> DE["PHASE E: MEMORY (Dreaming + Project Memory)"]
        DE --> DF{"Deploy authorized?"}
        DF -- "Yes" --> DG["DEPLOY & Business Memory Sync"]
        DF -- "No" --> DH["HALTED"]
        DG --> DH
    end

    U5 -- "Selected PBIs + change:<id>" --> D0
    U5 -- "Technical refinement only" --> DA
    U5 -- "Pause / Vision only" --> UP_PAUSE["Paused in UPSTREAM CHECKPOINT"]
```

---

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
| `09 — Handoff` | `M09` | Reconcile baseline fingerprints, verify artifact availability, and record authorized target. | `run-upstream` + target skill |

### Facilitation & State Persistence

- **Single Source of State:** Every phase updates `## UPSTREAM CHECKPOINT` inside `<business-root>/00-project-status/changes/<change-id>.md` using optimistic concurrency (`memory_graph.py --write --expect <id>=<fingerprint>`).
- **Interaction Policy:** Interactive mode (default) asks **one material question at a time** with grounded domain context and a recommended option. Autonomous mode (explicitly requested) records unapproved suggestions as `hypothesis` / `Provisional model assumption` and never self-approves business rules.
- **Handoff Targets:** `pause`, `scope-refinement`, `run-downstream`, or `direct-development`. Any target other than `pause` requires explicit `Handoff authorization`.

---

## 3. Downstream Orchestration (`run-downstream`)

`run-downstream` is the sovereign delivery loop. It manages product execution state under `docs/product/` and delegates every technical task to specialist agents. It **never** writes application code or tests itself.

### Invoke

```text
/harness-kit:run-downstream
```

Supply a `change:<id>`, a `business-memory` change file path (`00-project-status/changes/<id>.md`), a `PBB-Contract: 2` package, or a PRD/scope with project paths and restrictions.

### Initial Input Gate & Intake

1. **Action Selection:** If `docs/product/BACKLOG.md` exists, choose **`resume`** (preserve `docs/product/`) or **`reset`** (discard `docs/product/` and start fresh). If no `BACKLOG.md` exists and scope is supplied, `BOOTSTRAP` starts automatically.
2. **Upstream Handoff Intake:** When given `change:<id>`, `run-downstream` resolves `business-memory` read-only, verifies the `M09` handoff gate, maps `Selected PBIs` into cohesive functional features in `BACKLOG.md`, and preserves `change:<id>` traceability without mutating `UPSTREAM CHECKPOINT`.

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

`tdd-orchestrator` is the execution and quality engine at the center of `run-downstream` (`PHASE B`), and can also be invoked directly in interactive mode for bounded tasks. It enforces the **Iron Law of TDD: no production code without a failing test first**.

### Development & Quality Cycle

1. **RED (Test First):** Translates `004-*-test-scenarios.md` (autonomous mode) or acceptance criteria (interactive mode) into executable tests, and verifies that each new test fails for the expected reason before any production code is written.
2. **GREEN (Minimal Implementation):** Writes the smallest production change needed to make the failing tests pass.
3. **REFACTOR (Structural Quality):** Removes duplication and improves design while keeping the entire suite green and respecting architectural boundaries.
4. **Auto-Debugging Gate:** If tests fail unexpectedly, routes diagnosis to `developer-debugging` (evidence-driven root-cause analysis / 5 Whys) before attempting a fix.
5. **Final Validation:** Executes targeted and regression test suites and emits `docs/specs/{domain}/TDD-OUTPUT.json` with verified execution evidence for `PHASE C` (`the-grumpy-tech-lead` + `adversarial-qa`).

### How `tdd-orchestrator` Connects to Memory

| Memory Layer | Direction | What `tdd-orchestrator` Consumes or Produces |
| --- | --- | --- |
| **Long-Term (`project-memory`)** | **Reads** | Routes through `docs/.digest.md` and `docs/.graph.json` to load `docs/adr/ARCHITECTURE.md`, `docs/adr/TESTS.md` (test commands & conventions), feature micrographs (exact `code_files` / `test_files`), and validated **`## RED guidance`** before writing tests. |
| **Short-Term (`scope-refinement` & `docs/product/`)** | **Reads & Writes** | Consumes `003-*-tactical-design.md`, `004-*-test-scenarios.md`, and `REWORK-LOG.md` (on Phase C `RETRY`); writes `TDD-OUTPUT.json` for review gates. |
| **Long-Term (`project-dreaming` & `project-memory`)** | **Feeds** | Supplies verified test outputs and episode evidence so `project-dreaming` can propose new test-selection hypotheses and `project-memory` can update feature micrographs and sync `business-memory`. |

---

## 5. How Graphs Behave in the SDLC (Macro, Micro & Nano)

To prevent agents from scanning entire repositories or loading stale context into the prompt window, HarnessKit uses a **three-tier graph architecture** across both `business-memory` and `project-memory`. Graphs are **derived navigation metadata**, never a substitute for canonical documents or runtime state.

```mermaid
flowchart LR
    M["MACRO GRAPH<br/>(.graph.json)"] -->|"Routes to scope / doc"| MI["MICRO GRAPH<br/>(02-processes/<scope>/.graph.json<br/>& docs/feature/*.md micrographs)"]
    M -->|"Cross-repo pointers"| NA["NANO FEDERATION<br/>(project:* + .local-memory.toml<br/>+ related_projects)"]
    MI -->|"Exact code & test files"| AGENT["SDLC Agent<br/>(Planning / TDD / Review)"]
    NA -->|"Resolves service memory"| AGENT
```

### Graph Tiers & Their SDLC Functions

| Tier | Where It Lives | What It Contains | Role in the SDLC |
| --- | --- | --- | --- |
| **Macro Graph** | • `<business-root>/.graph.json`<br/>• `<project-root>/docs/.graph.json` | **Business:** Domain-wide records, multi-scope records, `project:*` nodes, active `change` nodes, and pointers to all Micro graphs (excludes archived changes and single-scope rules).<br/>**Project:** All ADRs, business docs, features, `related_docs` (`must_read` / `optional`), and `related_projects`. | **Orientation & 1-Hop Discovery:** Used in `run-upstream` (`00 Bootstrap`) and `run-downstream` (`BOOTSTRAP` / `PHASE A`) right after `.digest.md` to locate governing ADRs, active initiatives, and cross-domain impacts without scanning directories. |
| **Micro Graph** | • `<business-root>/02-processes/<scope>/.graph.json`<br/>• Embedded JSON inside `<project-root>/docs/feature/*.md` | **Business:** All records belonging/routed to `<scope>` (`read: must` or `optional`), intra-scope edges, `changes` continuity buckets (`pending`, `in_progress`, `archived`), `related_scopes`, and `projects`.<br/>**Project:** Feature micrograph (`entrypoints`, `registration_files`, `reference_files`, `code_files`, `test_files`) + evidence-grounded `knowledge` claims. | **Precision Execution Routing:** Used in `scope-refinement` (`PHASE A`) and `tdd-orchestrator` (`PHASE B`) to jump directly to the exact source files, test suites, and invariants for a feature, and to isolate active vs. archived business changes in a scope. |
| **Nano Graph (Federation)** | • `<business-root>/00-project-status/projects/*.md`<br/>• `<business-root>/.local-memory.toml` (gitignored)<br/>• `<project-root>/docs/.graph.json` (`related_projects`) | Maps upstream `project:<id>` records to downstream service repositories (`docs/.digest.md`, `docs/.graph.json`, pinned revisions, local checkout paths) and inter-service `depends_on` / `provides_to` links. | **Cross-Repository Traceability:** Used by `run-upstream` to check implementation feasibility, by `run-downstream` to resolve multi-repo context, and by `business-memory sync` to reconcile delivered code evidence back to the originating `change:<id>`. |

> [!IMPORTANT]
> **Hard Graph Invariant:** Never hand-edit `.graph.json` files or replace graph retrieval with `rglob`, `ls -R`, or `Get-ChildItem -Recurse`. Business graphs are managed deterministically by `skills/business-memory/scripts/memory_graph.py`; project graphs are managed by `skills/project-memory/scripts/generate_docs_graph.py`.

---

## 6. Human Control, Recovery & Safety Properties

- **Emergency Brake (`Ctrl+C`):** Interrupt any drifting autonomous run immediately.
- **Hot-Interception:** Pause, edit `BACKLOG.md` or `BOOTSTRAP-CONFIG.json`, and `resume` from the persisted `currentPhase` and `activeFeatureId`.
- **State-Before-Delegation:** `run-downstream` persists phase transitions and `DECISIONS.md` entries before invoking any sub-agent.
- **Evidence-Bound Gates:** Review verdicts (`TL.json`, `QA.json`) must match the active feature and domain; deployment never runs without explicit repository and user authorization.

---

## 7. SDLC Guardrails

Every agentic step in the SDLC is bounded by deterministic guardrails that prevent context drift, unauthorized decisions, and unverified code:

| Layer | Guardrail | Enforced By |
| --- | --- | --- |
| **Context & Graph Routing** | **No blind repo scans or manual graph edits:** Always load `.digest.md` → `.graph.json` (Macro) → Micro/Nano routes; `rglob` / `ls -R` / `Get-ChildItem -Recurse` and hand-editing `.graph.json` are prohibited. | `AGENTS.md`, `business-memory`, `project-memory` |
| **Upstream Discovery (`run-upstream`)** | **Single state & authority separation:** Persist state only in `## UPSTREAM CHECKPOINT` (no `docs/upstream/` or `UPSTREAM-STATE.json`). Model suggestions stay `hypothesis` / `Provisional model assumption` until human approval. `M09` blocks `Handoff: completed` on `conflict_blocked`, `stale`/`blocked` phases, or unreconciled baselines. | `run-upstream`, `pbb-design`, `memory_graph.py --expect` |
| **Downstream Orchestration (`run-downstream`)** | **Strict delegation & no silent deploy:** The orchestrator never writes code or tests itself. State transitions are written before delegation. `BLOCKED` cascades to dependents; `FAILED` does not. `DEPLOY`, `git commit`, and `git push` are skipped unless explicitly authorized. | `run-downstream` |
| **TDD & Diagnosis (`tdd-orchestrator`)** | **Iron Law of TDD & 5-Whys gate:** No production code without a verified failing test (`RED` first). Unexpected failures route to `developer-debugging` for root-cause diagnosis before fixes. | `tdd-orchestrator`, `developer-debugging` |
| **Review & QA Gates (`PHASE C` / `hrns qa`)** | **Dual threshold + absolute security veto:** `the-grumpy-tech-lead` (`TL.json`) and `adversarial-qa` (`QA.json`) must meet `scoreThresholdTL` / `scoreThresholdAdv` (default `0.70`) within `maxReworks` (default `2`). Any `HIGH`/`CRITICAL` vulnerability or crash fails the gate regardless of score. Runtime `qa-orchestrator` requires runner readiness, command preview, and explicit execution confirmation. | `harness-tech-lead`, `harness-qa`, `qa-orchestrator` |
| **Memory & Learning Promotion** | **Evidence-grounded & human-gated:** `project-memory` enforces character budgets (`<= 5,000` LF chars for `.digest.md`, `<= 20,000` for canonical docs) and fails closed on overflow. `project-dreaming` hypotheses require paired `dream-evaluator` verification before publishing `## RED guidance`. `meta-harness` requires `>= 3` traces and explicit human approval before modifying active skills. | `project-memory`, `dream-evaluator`, `meta-harness` |
