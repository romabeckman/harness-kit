# 🔧 HarnessKit

![HarnessKit - Upstream & Downstream Agentic Engineering](docs/assets/harness-cycle-banner.png)

[![GitHub Sponsors](https://img.shields.io/github/sponsors/romabeckman?style=flat&logo=githubsponsors&label=Sponsor)](https://github.com/sponsors/romabeckman)

> **Harness Engineering**: A reliable AI agent is not just a raw model. It is defined as:
> $$\text{Reliable Agent} = \text{Model (AI)} + \text{Harness (Controls)} + \text{Human Auditor}$$

HarnessKit is an AI-assisted software engineering framework built on **Harness Engineering**—the principle that true reliability comes from enclosing generative models inside structured execution scaffolds, **dual persistent memory** (business-domain + project-technical), collaborative **Upstream Discovery**, and sovereign **Downstream Delivery** with strict test-driven quality loops.

---

## 🧭 Upstream & Downstream Agentic Engineering

Modern software delivery fails when AI agents jump straight to code without shared business context, or lose architectural constraints across sessions. HarnessKit solves this with two connected orchestration engines backed by two complementary memory systems:

```text
┌─────────────────────────────────────────────────────────────────────────────┐
│ 1. UPSTREAM DISCOVERY (`run-upstream`)                                      │
│    Business Memory (`00–05`) ↔ Discovery → Vision → PBB → Prototype         │
│    Persists checkpoints in `00-project-status/changes/<id>.md`              │
└──────────────────────────────────────┬──────────────────────────────────────┘
                                       │  Authorized Handoff (M09)
                                       │  `change:<id>` + Selected PBIs
                                       ▼
┌─────────────────────────────────────────────────────────────────────────────┐
│ 2. DOWNSTREAM DELIVERY (`run-downstream`)                                   │
│    BOOTSTRAP → PLANNING (DDD) → DEVELOPMENT (TDD) → REVIEW (TL + QA)        │
│    Enforces Product State Machine (`COMPLETED` / `RETRY` / `BLOCKED`)       │
└──────────────────────────────────────┬──────────────────────────────────────┘
                                       │
                                       ▼
┌─────────────────────────────────────────────────────────────────────────────┐
│ 3. MEMORY & LEARNING SYNC                                                   │
│    `project-dreaming` → `project-memory` (ADRs, Features, .digest.md)       │
│    `business-memory` (`sync` / `consolidate`) reconciles `change:<id>`      │
└─────────────────────────────────────────────────────────────────────────────┘
```

---

## 🧠 Dual Persistent Memory Architecture

AI models suffer from context drift across sessions. HarnessKit treats memory as part of the engineering harness—not a property of the model—splitting **business truth** from **codebase truth**:

### 1. Business Memory (`business-memory`) — *Upstream Domain Brain*
> **Dedicated domain repository (`00`–`05`) across products and services**

* **Canonical Areas (`00`–`05`):** Organizes `00-project-status` (roadmap, risks, dependencies, `changes/`), `01-business` (vision, `Is / Is Not / Does / Does Not`, glossary, capabilities, rules), `02-processes`, `03-product` (`DESIGN.md`, `EXPERIENCE.md`, prototype attachments), `04-architecture` (bounded contexts, shared contracts), and `05-knowledge`.
* **Memory routing (`memory_graph.py`):**
  * **Macro Graph (`.graph.json`).** Directory for shared domain records, projects, active changes, and scope indexes.
  * **Scope Graph (`02-processes/<scope>/.graph.json`).** Records, reading policies, and active and archived changes for a business scope.
  * **Initiative Graph (`00-project-status/.graph.json`).** Direct lookups between active changes, linked documents, and persisted prototypes.
  * **Project Federation.** Optional pointers from `project:*` records to each project's memory. `.local-memory.toml` can map local checkouts.
* **Authority Separation:** Explicitly distinguishes `hypothesis`, `proposal`, `human-validated decision`, and `effective operational behavior`.
* **Deep Dive:** [Long-Term Memory — Business Memory](docs/workflow/LONG-TERM-MEMORY.md#2-business-memory-business-memory--upstream-domain-truth)

### 2. Project Memory (`project-memory`) — *Downstream Technical Brain*
> **Living technical documentation inside each software repository's `docs/`**

* **Architecture Decision Records (ADRs):** Enforces mandatory baseline rules in `docs/adr/ARCHITECTURE.md` and `docs/adr/TESTS.md` (frameworks, conventions, coverage bars).
* **Token-Efficient Routing:** Generates `docs/.digest.md` (`<= 5,000` chars, `< 60` lines) and `docs/.graph.json` for 1-hop document and dependency lookup.
* **Feature Micrographs:** Embeds machine-readable routing blocks (`entrypoints`, `registration_files`, `reference_files`, `code_files`, `test_files`) and evidence-grounded domain claims inside `docs/feature/*.md`.
* **Deep Dive:** [Long-Term Memory — Project Memory](docs/workflow/LONG-TERM-MEMORY.md#3-project-memory-project-memory--downstream-technical-truth)

---

## 🔭 Run Upstream (`run-upstream`)

> **Collaborative, resumable product discovery inspired by Lean Inception.**

`run-upstream` orchestrates multi-session upstream framing without creating parallel state files—all initiative state lives inside `business-memory` (`00-project-status/changes/<change-id>.md` via `## UPSTREAM CHECKPOINT`).

```text
00 Bootstrap → 01 Discovery → 02 Vision → 03 Personas → 04 Design (PBB)
                                                               │
09 Handoff ← 08 Synthesis ← 07 Prototyping ← 06 Sequencing ← 05 Assessment
```

* **Integrated Skills:** Delegates backlog construction to **`pbb-design`** (`PBB-Contract: 2` under `<work-repository>/docs/pbb/<pbb-id>/`) and exploratory wireframes/flows to **`ui-prototype`** / **`read-ui-prototype`**.
* **One Material Question at a Time:** In interactive mode (default), consults `business-memory` and existing `Qxx` decisions first, presents grounded context + recommendation, and lets participants accept, replace, defer, or mark unknown.
* **Authorized Handoff Gate (`M09`):** Reconciles baseline fingerprints (`--expect`) and produces a verified handoff packet targeting `pause`, `scope-refinement`, `run-downstream`, or `direct-development`.

---

## ⚙️ Run Downstream (`run-downstream`)

> **Sovereign delivery loop from refined scope to verified, documented code.**

`run-downstream` chains the downstream foundation skills into an atomic, fault-tolerant loop. It manages product state under `docs/product/` (`BACKLOG.md`, `DEVELOPMENT-STATE.md`, `DECISIONS.md`, `BOOTSTRAP-CONFIG.json`) and delegates every technical task to specialist agents.

```text
BOOTSTRAP (intake `change:<id>`, PBB, or PRD)
    │
    ▼
PHASE A: PLANNING ──→ `scope-refinement` (DDD: 001–004 specs & Given-When-Then scenarios)
    │
    ▼
PHASE B: DEVELOPMENT ──→ `tdd-orchestrator` (Iron Law: RED → GREEN → REFACTOR; `developer-debugging` on failure)
    │
    ▼
PHASE C: REVIEW ──→ `the-grumpy-tech-lead` (TL.json) + `adversarial-qa` (QA.json) in parallel
    │                     ├── RETRY → logs to `REWORK-LOG.md`, loops back to Phase B
    │                     └── PASS / FAIL / BLOCK → PHASE D: STATE CHECK
    ▼
PHASE D: STATE CHECK ──→ cascades `BLOCKED` to dependents, selects next feature or advances
    │
    ▼
PHASE E: MEMORY ──→ `project-dreaming` + `project-memory` (+ authorized `DEPLOY` / `business-memory` sync)
```

![Autonomous State Machine](docs/assets/update-state-machine.png)

* **Live Auditing in the Cockpit:**
  * **Emergency Brake (`Ctrl+C`):** Stop execution immediately if architectural drift occurs.
  * **Hot-Interception:** Edit backlog or inject requirements mid-flight; resume cleanly from persisted `currentPhase`.
  * **Product State Machine:** Tracks `COMPLETED`, `RETRY`, `BLOCKED`, and `FAILED` across dynamic quality thresholds (`scoreThresholdTL`, `scoreThresholdAdv`, `maxReworks`).

---

## 🏛️ The Downstream Foundation Triad

Whether invoked through `run-downstream` or used individually in daily pair-programming, every delivery rests on three core skills:

![HarnessKit - Foundation Triad](docs/assets/triad.png)

1. **`project-memory`:** Supplies architectural boundaries, test commands, and feature micrographs before coding; updates living docs after delivery.
2. **`scope-refinement`:** Runs 4-phase Domain-Driven Design (`001-problem-space.md` → `002-context-map.md` → `003-*-tactical-design.md` → `004-*-test-scenarios.md`) to eliminate ambiguity before code exists.
3. **`tdd-orchestrator`:** Enforces the **Iron Law of TDD**—no production code without a failing test first—coordinating `RED` → `GREEN` → `REFACTOR`, `developer-debugging` (5 Whys), and regression checks.

---

## 🚀 Execution Modes: Interactive vs. Autonomous

### Mode A: Interactive Pair-Programming (Human in the Driver's Seat)
Invoke only the smallest skill that covers your task:
* `/harness-kit:business-memory` — Retrieve or consolidate persistent upstream domain memory (`00`–`05`).
* `/harness-kit:run-upstream` — Facilitate collaborative Lean Inception discovery, PBB, prototyping, and handoff.
* `/harness-kit:memory-setup` — Inspect a code repository and initialize `project-memory`.
* `/harness-kit:pbb-design` — Turn an initial product scope into a `PBB-Contract: 2` backlog.
* `/harness-kit:scope-refinement` — Model a complex domain in DDD before implementation.
* `/harness-kit:tdd-orchestrator` — Execute test-first implementation for clear, bounded tasks.

### Mode B: Sovereign Autonomous Loop (`run-downstream` & `hrns run`)
Supply a `change:<id>`, PBB package, or PRD to `/harness-kit:run-downstream` (or `hrns run` in the CLI). After the initial `resume` / `reset` gate, the orchestrator executes Planning, TDD, Review, State Check, and Memory end-to-end without pausing. See [Agentic SDLC Guide](docs/workflow/SDLC.md).

---

## 🛡️ Quality Gates & Self-Optimization

* **🔍 Socratic Code Review (`the-grumpy-tech-lead`):** Exposes N+1 queries, memory leaks, race conditions, and SOLID violations through Socratic architectural questions and structured `TL.json` verdicts.
* **🎯 Adversarial QA (`adversarial-qa`):** Probes boundaries, abuse cases, and security vulnerabilities against machine-readable specs, returning `QA.json`.
* **🧪 Runtime Acceptance QA (`qa-orchestrator`):** Executes acceptance scenarios against a running application via `hrns qa` with runtime evidence and coverage reports.
* **🧬 Meta-Harness Optimization (`harness-tracer` → `harness-evaluator` → `meta-harness`):** Records session traces to `docs/harness-history/traces/`, computes Pareto frontier scores, and proposes targeted `SKILL.md` improvements for human approval.

---

## 🌙 Project Dreaming

Project Dreaming turns evidence from completed deliveries into falsifiable test-selection hypotheses (`docs/harness-history/learning/`). On explicit request in a fresh session, **`dream-evaluator`** compares matched baseline vs. variant TDD runs with independent verification; validated hypotheses are published by `project-memory` into the owning feature's `## RED guidance` section. See [Project Dreaming](docs/workflow/PROJECT-DREAMING.md).

---

## 📦 Installation & Quick Commands

HarnessKit is distributed as a plugin compatible with major AI developer ecosystems:

### Claude Code
```bash
/plugin marketplace add romabeckman/harness-kit
/plugin install harness-kit@harness-kit
/harness-kit:run-upstream --help
```

### GitHub Copilot CLI
```bash
copilot plugin marketplace add romabeckman/harness-kit
copilot plugin install harness-kit@harness-kit
```

### Google Antigravity CLI
```bash
agy plugin install https://github.com/romabeckman/harness-kit
```

### Codex CLI
```bash
codex plugin marketplace add https://github.com/romabeckman/harness-kit
codex plugin add harness-kit@harness-kit
```

---

## 💻 SDK & CLI — `@romabeckman/hrns`

Use `hrns run` to execute the sovereign downstream loop from CI/CD or a terminal, or `hrns qa` to run runtime acceptance tests with evidence:

```bash
git clone https://github.com/romabeckman/harness-kit.git
cd harness-kit/sdk
npm install
npm run build
npm install -g .
```

Run from any project repository:
```bash
hrns run
```

> 📄 Full SDK documentation: [`sdk/README.md`](sdk/README.md)  
> 📘 QA command scope and usage: [`sdk/docs/QA-TESTER-SCOPE.md`](sdk/docs/QA-TESTER-SCOPE.md)

---

## 🛠️ What's Inside

### Core Skills (`/skills`)

| Category | Skill | Core Function |
| --- | --- | --- |
| **Upstream & Memory** | **[Business Memory](skills/business-memory/SKILL.md)** (`business-memory`) | Maintains a separate domain repository (`00`–`05`) with Macro, Scope, and Initiative Graphs and optional Project Federation. |
| **Upstream & Memory** | **[Run Upstream](skills/run-upstream/SKILL.md)** (`run-upstream`) | Orchestrates Lean Inception discovery, PBB, MVP sequencing, prototyping, and authorized handoffs. |
| **Upstream & Memory** | **[PBB Design](skills/pbb-design/SKILL.md)** (`pbb-design`) | Turns initial scope into a `PBB-Contract: 2` Markdown backlog with evidence and decisions by PBI. |
| **Upstream & Memory** | **[UI Prototype](skills/ui-prototype/SKILL.md)** (`ui-prototype`) | Creates local prototypes at requested visual fidelity or reads mockups into frontend specs. |
| **Upstream & Memory** | **[Read UI Prototype](skills/read-ui-prototype/SKILL.md)** (`read-ui-prototype`) | Read-only entry point for turning supplied screens into structured frontend specifications. |
| **Downstream & Memory** | **[Project Memory](skills/project-memory/SKILL.md)** (`project-memory`) | Maintains persistent technical documentation (`docs/adr/`, `docs/feature/`, `.digest.md`, `.graph.json`). |
| **Downstream & Memory** | **[Memory Setup](skills/memory-setup/SKILL.md)** (`memory-setup`) | Inspects a repository, proposes its memory structure, and builds it via `project-memory`. |
| **Downstream & Memory** | **[Scope Refinement](skills/scope-refinement/SKILL.md)** (`scope-refinement`) | 4-phase DDD orchestrator producing Bounded Contexts, Tactical Design, and Given-When-Then scenarios. |
| **Downstream & Memory** | **[TDD Orchestrator](skills/tdd-orchestrator/SKILL.md)** (`tdd-orchestrator`) | Enforces `RED → GREEN → REFACTOR` and coordinates test-first implementation. |
| **Downstream & Memory** | **[Run Downstream](skills/run-downstream/SKILL.md)** (`run-downstream`) | Sovereign loop manager automating planning, TDD, review, state check, and memory sync. |
| **Quality Gates** | **[The Grumpy Tech Lead](skills/the-grumpy-tech-lead/SKILL.md)** (`the-grumpy-tech-lead`) | Socratic technical reviewer exposing architectural vulnerabilities and systemic risks. |
| **Quality Gates** | **[Adversarial QA](skills/adversarial-qa/SKILL.md)** (`adversarial-qa`) | Executes adversarial boundary and security testing, returning structured JSON verdicts. |
| **Quality Gates** | **[QA Orchestrator](skills/qa-orchestrator/SKILL.md)** (`qa-orchestrator`) | Plans and executes runtime acceptance scenarios via `hrns qa` with evidence reports. |
| **Optimization** | **[Harness Tracer](skills/harness-tracer/SKILL.md)** (`harness-tracer`) | Records structured execution traces to `docs/harness-history/traces/`. |
| **Optimization** | **[Project Dreaming](skills/project-dreaming/SKILL.md)** (`project-dreaming`) | Reviews development episodes and records falsifiable test-selection hypotheses. |
| **Optimization** | **[Dream Evaluator](skills/dream-evaluator/SKILL.md)** (`dream-evaluator`) | Evaluates a named hypothesis on a distinct task and submits validated RED guidance. |
| **Optimization** | **[Harness Evaluator](skills/harness-evaluator/SKILL.md)** (`harness-evaluator`) | Computes composite quality scores and identifies Pareto frontier configurations. |
| **Optimization** | **[Meta-Harness](skills/meta-harness/SKILL.md)** (`meta-harness`) | Diagnoses failure patterns across sessions and proposes targeted skill improvements. |

### Expert Agents (`/agents`)

| Agent | Role | Focus |
| --- | --- | --- |
| **[CTO](agents/cto.md)** | Business & Delivery Strategy | Routes business discovery through PBB and starts autonomous delivery when requested. |
| **[Software Architect](agents/software-architect.md)** | System Design & Refinement | DDD modeling, architectural decisions, tactical planning, and memory maintenance. |
| **[Developer Backend](agents/developer-backend.md)** | Backend Engineering | APIs, persistence, and server-side business logic with TDD. |
| **[Developer Frontend](agents/developer-frontend.md)** | Frontend Engineering | UI/UX implementation, accessibility, and client-side performance with TDD. |
| **[Developer QA](agents/developer-qa.md)** | QA Engineering | Test strategy, E2E/contract/load suites, and coverage audits. |
| **[Developer DevOps](agents/developer-devops.md)** | Platform Engineering | CI/CD pipelines, containers, IaC, and observability. |
| **[Developer Debugging](agents/developer-debugging.md)** | Root Cause Specialist | Evidence-driven bug investigation and 5-Whys diagnosis. |
| **[Harness Tech Lead](agents/harness-tech-lead.md)** | Automated Code Review | Evaluates systemic risks, scalability, security, and design patterns. |
| **[Harness QA](agents/harness-qa.md)** | Adversarial Validation | Edge-case probing, contract validation, and security testing. |
| **[Meta-Harness Agent](agents/meta-harness-agent.md)** | Harness Optimizer | Routes tracing, evaluation, and skill prompt evolution. |

---

## 📖 Deep-Dive Documentation

Explore the complete knowledge base inside `docs/workflow/`:

* **[Workflow Index](docs/workflow/README.md)** — Main navigation index for skills and agents.
* **[Agentic SDLC (`run-upstream` & `run-downstream`)](docs/workflow/SDLC.md)** — End-to-end SDLC orchestration, Product State Machine, and memory routing.
* **[Long-Term Memory](docs/workflow/LONG-TERM-MEMORY.md)** — Unified guide to `business-memory` (`00`–`05`), `project-memory` (`docs/`), and experiential learning.
* **[Short-Term Memory](docs/workflow/SHORT-TERM-MEMORY.md)** — Working memory for `pbb-design`, `scope-refinement` (DDD), `ui-prototype`, and `docs/product/`.
* **[Daily Use Playbook](docs/workflow/PLAYBOOK-DAILY-USE.md)** — Tactical routing guide and command flows for daily development.
* **[Project Dreaming](docs/workflow/PROJECT-DREAMING.md)** — How delivery evidence becomes validated `RED guidance`.
* **[Harness Optimization](docs/workflow/META-HARNESS.md)** — Execution tracing, Pareto evaluation, and prompt evolution.

---

## 💡 Philosophy

* **Harness Engineering** — Reliability comes from controls, memory, and gates, not raw model size.
* **Dual Memory Separation** — Keep durable business domain truth (`business-memory`) separate from service-level technical memory (`project-memory`).
* **Upstream Before Downstream** — Frame problems, boundaries, PBIs, and prototypes before committing to autonomous code generation.
* **Test-Driven Development** — Write tests first. Always. No exceptions.
* **Domain-Driven Design** — Model the problem space before writing code.
* **Socratic over Prescriptive** — Ask questions that force root-cause understanding rather than shallow copy-paste answers.
* **Continuous Self-Improvement** — Measure every session and evolve harnesses empirically.

---

## Support HarnessKit

HarnessKit is an open-source project. If it helps your development workflow,
consider supporting its continued development.

[Sponsor HarnessKit](https://github.com/sponsors/romabeckman)

Your support helps fund maintenance, documentation, research, and new features.

## Contributing & Community

* **Issues & Feedback:** <https://github.com/romabeckman/harness-kit/issues>
* **Author:** [Romario Beckman](https://www.linkedin.com/in/romabeckman/)
* **Contributors:** [@lnonatto98](https://github.com/lnonatto98), [@correriadev](https://github.com/correriadev)
* **License:** MIT License — see [LICENSE](LICENSE) for details.

### References
* Anthropic. [The components of agent memory](https://www.anthropic.com/research/components-of-agent-memory).
* Lee, Y., Nair, R., Zhang, Q., Khattab, O., Finn, C., & Lee, K. (2026). *Meta-Harness: End-to-End Optimization of Model Harnesses*. [arXiv:2603.28052](https://arxiv.org/abs/2603.28052).
* Birgitta Böckeler (2026). [Harness engineering for coding agent users](https://martinfowler.com/articles/harness-engineering.html).
* Paulo Caroli. [Lean Inception](https://caroli.org/).
* Fábio Aguiar & Paulo Caroli. [Product Backlog Building (PBB)](https://www.pbb.plus/).
