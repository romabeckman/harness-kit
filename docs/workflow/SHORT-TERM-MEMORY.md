# ⚡ Short-Term Memory: PBB, Scope Refinement & Execution State

While [Long-Term Memory](LONG-TERM-MEMORY.md) preserves durable business rules and technical architecture across releases, **Short-Term (Working) Memory** holds the active, initiative-scoped artifacts assembled to frame a change, model its domain, and drive implementation to completion.

---

## 1. Role of Short-Term Memory in the Harness

Short-term memory bridges **long-term knowledge** and **code execution**. It gives agents structured, unambiguous working context for *one active initiative or delivery cycle* without polluting canonical ADRs (`docs/adr/`) or durable domain baselines (`01`–`05`) with unvalidated drafts, task tables, or rework logs.

```mermaid
flowchart LR
    LTM["Long-Term Memory<br/>(business-memory + project-memory)"] -->|"1. Retrieve context & constraints"| PBB["PBB Design & UI Prototype<br/>(working package)"]
    PBB -->|"2. Selected PBIs & decisions"| SR["Scope Refinement (DDD)<br/>(docs/specs/<domain>/)"]
    SR -->|"3. Ordered tasks & Given-When-Then"| PROD["Execution State<br/>(docs/product/)"]
    PROD -->|"4. Verified delivery"| LTM
```

---

## 2. PBB Working Packages

In standalone mode without a caller destination, **`pbb-design`** writes the working backlog and companions under `docs/pbb/<pbb-id>/` following **`PBB-Contract: 2`**. Use the package with the SDK or as evidence for a separately authorized independent scope. Linked downstream intake follows the verified change and selected PBIs.

### Backlog package and linked prototypes

| Artifact | Purpose |
| --- | --- |
| `PBB.md` | Core backlog contract: Product, Problems (`PRxx`), Expectations (`EXxx`), Personas (`PExx`), Functionalities (`FNxx`), Product Backlog (`PBIxx`), Traceability, Assumptions, and Open Questions (`Qxx`). |
| `flows/FLxx.md` | Main, alternate, and exception user/system flows when journey complexity warrants separation. |
| `details/FNxx.md` | Detailed acceptance criteria, atomic rules, and edge cases per functionality. |
| `rules.md` / `decisions.md` / `coverage.md` | Warranted companion indexes for business rules, human `Qxx` dispositions, and traceability coverage. |
| `ui-prototype/<slug>/` | Exploratory prototypes (`ui-prototype` / `read-ui-prototype`) indexed in `PBB.md` with explicit fidelity (`low`, `medium`, `high`) and behavior (`static`, `scripted`, `functional`). |

During integrated discovery, `PBB.md` starts with the first grounded product context. It grows as personas, functionality, priorities and review findings become available. Business Memory uses an isolated operation under `.temp/<change-id>/` for drafts, phase deltas and PBB revisions. Successful publication cleans up the consumed files. Interrupted work remains available for [recovery](../../skills/business-memory/references/INITIATIVE-MEMORY.md#managed-operations). The PBB lives in `00-project-status/pbb/<change-id>/<pbb-id>/`. New prototypes are generated directly in `03-product/design/prototypes/<change-id>/<slug>/` and registered before participant review. Corrections use a working copy until validation succeeds. Resume from initiative records. The change links published files for handoff.

### Incremental Slices & Readiness

`pbb-design` can run end-to-end (`full`) or incrementally as `run-upstream` advances through slices (`discovery`, `personas`, `design`, `sequencing`, `prototype`, `selective-review`):

- **Separates** `Journey step` (usage order), functional dependency, and commercial `Delivery rank`.
- **Marks** each PBI as `ready_for_refinement` (central behavior and rules clear) or `needs_clarification` (material decision still open).
- **Never** confirms a business decision from a model assumption; unapproved suggestions remain `Provisional model assumption`.

---

## 3. Technical Working Memory: `scope-refinement` (DDD)

On a route that needs technical refinement, **`scope-refinement`** translates selected PBIs and `project-memory` constraints into four sequential Domain-Driven Design specifications under `docs/specs/{domain}/`:

| Phase | Artifact | Contents |
| --- | --- | --- |
| **Phase 1: Problem Space** | `001-problem-space.md` | Domain Events, Subdomains (Core, Supporting, Generic), and Ubiquitous Language. |
| **Phase 2: Context Map** | `002-context-map.md` | Bounded Contexts, Upstream/Downstream relationships, and integration patterns. |
| **Phase 3: Tactical Design** | `003-*-tactical-design.md` | Aggregates, Entities, Value Objects, Domain Services, and **ordered implementation tasks (JSON)**. |
| **Phase 4: Test Scenarios** | `004-*-test-scenarios.md` | Concrete **Given-When-Then** test scenarios mapped directly to tactical tasks. |

### Interactive vs. Autonomous Execution

- **Interactive:** Runs Phase 0 input collection, asks refinement questions, and pauses at verification gates.
- **Autonomous (refined route or Phase A of the complete route):** Receives `${scope}`, `${projectPaths}`, and `${domain}` from the orchestrator, resolves questions using grounded recommendations without human pauses, and outputs `004-*-test-scenarios.md` + task JSON for `tdd-orchestrator`.

---

## 4. Downstream Execution Working Memory: `docs/product/`

On the complete delivery route, `autonomous-orchestrator` maintains resumable state under `<state-root>/docs/product/`:

| File | Role |
| --- | --- |
| `BACKLOG.md` | Feature table (`ID | Title | Domain | Agent | Priority | Dependencies | Reworks | Score (TL) | Score (Adv) | Status`). |
| `DEVELOPMENT-STATE.md` | Task-level progress extracted from `003-*-tactical-design.md`, including phase and status per task. |
| `DECISIONS.md` | Audit log of orchestrator transitions, PBB-to-feature mappings, and provisional assumptions. |
| `BOOTSTRAP-CONFIG.json` | Quality gates, steering rules, `currentPhase`, `activeFeatureId`, and cycle count. |
| `REWORK-LOG.md` | Failure details from Phase C `RETRY` verdicts guiding the next TDD iteration. |
| `docs/specs/{domain}/TDD-OUTPUT.json`, `TL.json`, `QA.json` | Machine-readable handoff and review verdicts between Phase B and Phase C. |

---

## 5. Promotion & Cleanup Lifecycle

Technical working files can be retired once their verified outcomes are promoted. Business Design retains the upstream source material.

1. **Upstream → Long-Term:** Approved vision, rules, capabilities, and UX baselines from the imported package are consolidated into their owning business-memory records. The persisted package retains provisional evidence and open decisions.
2. **Downstream → Long-Term:** After verified delivery, `project-memory` records technical outcomes. For linked work, `business-memory sync` reconciles `DELIVERY PROGRESS` on the originating change when separately authorized.
3. **Reset Safety:** The complete route requires explicit reset authorization before replacing existing `docs/product/` state.
