# 🔧 HarnessKit

![The operator starts run-downstream after an authorized upstream handoff. Technical Discovery selects the delivery route. Runtime acceptance QA is available separately through hrns qa.](docs/assets/harness-cycle-banner.png)

[![GitHub Sponsors](https://img.shields.io/github/sponsors/romabeckman?style=flat&logo=githubsponsors&label=Sponsor)](https://github.com/sponsors/romabeckman)

> **Harness Engineering**: A reliable AI agent is not just a raw model. It is defined as:
> $$\text{Reliable Agent} = \text{Model (AI)} + \text{Harness (Controls)} + \text{Human Auditor}$$

HarnessKit is an AI-assisted software engineering framework built on **Harness Engineering**—the principle that true reliability comes from enclosing generative models inside structured execution scaffolds, **dual persistent memory** (business-domain + project-technical), collaborative **Upstream Discovery**, and sovereign **Downstream Delivery** with strict test-driven quality loops.

---

## 🧭 Upstream & Downstream Agentic Engineering

HarnessKit connects product discovery and software delivery through two persistent memories. Start `run-upstream` for business discovery, UX validation and PBB. It records the selected scope and handoff evidence in Business Memory. To develop that scope, the operator invokes `run-downstream` separately with the change ID. Project Memory supplies the technical context for each authorized checkout.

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

`run-upstream` orchestrates multi-session upstream framing without creating parallel state files—all initiative state lives inside `business-memory` through the change record, its checkpoint and linked initiative records.

```text
00 Bootstrap → 01 Discovery → 02 Vision → 03 Personas → 04 Design (PBB)
                                                               │
09 Handoff ← 08 Synthesis ← 07 Prototyping ← 06 Sequencing ← 05 Assessment
```

* **Integrated Skills:** Delegates backlog construction to **`pbb-design`** (`PBB-Contract: 2`, published to `00-project-status/pbb/<change-id>/<pbb-id>/`) and exploratory wireframes/flows to **`ui-prototype`** / **`read-ui-prototype`**.
* **One Material Question at a Time:** In interactive mode (default), consults `business-memory` and existing `Qxx` decisions first, presents grounded context + recommendation, and lets participants accept, replace, defer, or mark unknown.
* **Authorized Handoff Gate (`M09`):** Reconciles baseline fingerprints (`--expect`) and records the verified handoff and its target. The recipient starts the next workflow explicitly.

---

## ⚙️ Run Downstream (`run-downstream`)

`run-downstream` prepares the workspace and runs Technical Discovery. For each application delivery, it compares the eligible `Refined` and `Direct` paths, explains their risks and costs, and asks the operator to choose. Infrastructure and platform slices go to `developer-devops`.

| Route | When to use it | Execution |
| --- | --- | --- |
| Direct | A localized fix or change with clear behavior and verification | `tdd-orchestrator` |
| Refined | Bounded work that still needs technical design or test scenarios | `scope-refinement`, then `tdd-orchestrator` |
| Infrastructure / platform | Infrastructure as code, CI/CD, observability or other platform changes | `developer-devops` |

Bootstrap validates the checkouts and verifies or saves authorized links through `local-memory` before deciding whether a handoff is eligible. It reuses architecture and test evidence from Project Memory and asks about unresolved technical decisions. Linked delivery results are reconciled with Business Memory under separate sync authorization. See the [Agentic SDLC guide](docs/workflow/SDLC.md).

---

## 🏛️ The Downstream Foundation Triad

![Project Memory supplies context to both paths. Direct goes to TDD, and Refined prepares design and test scenarios first. Delivery evidence feeds back into Project Memory.](docs/assets/triad.png)

Whether invoked through `run-downstream` or used individually in daily pair-programming, these three skills cover technical context, refinement when needed, and implementation:

1. **`project-memory`:** Supplies architectural boundaries, test commands, and feature micrographs before coding; updates living docs after delivery.
2. **`scope-refinement`:** Runs 4-phase Domain-Driven Design (`001-problem-space.md` → `002-context-map.md` → `003-*-tactical-design.md` → `004-*-test-scenarios.md`) to eliminate ambiguity before code exists.
3. **`tdd-orchestrator`:** Enforces the **Iron Law of TDD**—no production code without a failing test first—coordinating `RED` → `GREEN` → `REFACTOR`, `developer-debugging` (5 Whys), and regression checks.

---

## 🚀 Execution Modes: Interactive vs. Autonomous

### Mode A: Interactive Pair-Programming (Human in the Driver's Seat)
Invoke only the smallest skill that covers your task:
* `/harness-kit:help` - Get guidance on installation, project workflow setup, and skill selection.
* `/harness-kit:business-memory` — Retrieve or consolidate persistent upstream domain memory (`00`–`05`).
* `/harness-kit:run-upstream` — Facilitate collaborative Lean Inception discovery, PBB, prototyping, and handoff.
* `/harness-kit:memory-setup` — Inspect a code repository and initialize `project-memory`.
* `/harness-kit:pbb-design` — Turn an initial product scope into a `PBB-Contract: 2` backlog.
* `/harness-kit:scope-refinement` — Model a complex domain in DDD before implementation.
* `/harness-kit:tdd-orchestrator` — Execute test-first implementation for clear, bounded tasks.

### Mode B: Downstream delivery and autonomous execution

Invoke `/harness-kit:run-downstream` with a change ID or explicitly authorized independent scope and the project paths. For autonomous delivery, invoke `/harness-kit:autonomous-orchestrator` separately or use the SDK workflow through `hrns run`. See the [Agentic SDLC guide](docs/workflow/SDLC.md).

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

### Plugin prerequisites

Sign in to your coding CLI and install the plugin using the commands below. Skills such as `memory-setup` and `business-memory` require **Python 3.11+** in the agent's shell. Check with `python --version` or `python3 --version`. Install Git for repository workflows. To use `hrns`, see the [SDK prerequisites](sdk/README.md#prerequisites).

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
npm ci
npm run build
npm install -g .
hrns version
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
| **Support** | **[Help](skills/help/SKILL.md)** (`help`) | Answers practical HarnessKit questions using the README and workflow guides. |
| **Upstream & Memory** | **[Business Memory](skills/business-memory/SKILL.md)** (`business-memory`) | Maintains a separate domain repository (`00`–`05`) with Macro, Scope, and Initiative Graphs and optional Project Federation. |
| **Upstream & Memory** | **[Run Upstream](skills/run-upstream/SKILL.md)** (`run-upstream`) | Orchestrates Lean Inception discovery, PBB, MVP sequencing, prototyping, and authorized handoffs. |
| **Upstream & Memory** | **[PBB Design](skills/pbb-design/SKILL.md)** (`pbb-design`) | Turns initial scope into a `PBB-Contract: 2` Markdown backlog with evidence and decisions by PBI. |
| **Upstream & Memory** | **[UI Prototype](skills/ui-prototype/SKILL.md)** (`ui-prototype`) | Creates local prototypes at requested visual fidelity or reads mockups into frontend specs. |
| **Upstream & Memory** | **[Read UI Prototype](skills/read-ui-prototype/SKILL.md)** (`read-ui-prototype`) | Read-only entry point for turning supplied screens into structured frontend specifications. |
| **Downstream & Memory** | **[Project Memory](skills/project-memory/SKILL.md)** (`project-memory`) | Maintains persistent technical documentation (`docs/adr/`, `docs/feature/`, `.digest.md`, `.graph.json`). |
| **Downstream & Memory** | **[Memory Setup](skills/memory-setup/SKILL.md)** (`memory-setup`) | Inspects a repository, proposes its memory structure, and builds it via `project-memory`. |
| **Downstream & Memory** | **[Scope Refinement](skills/scope-refinement/SKILL.md)** (`scope-refinement`) | 4-phase DDD orchestrator producing Bounded Contexts, Tactical Design, and Given-When-Then scenarios. |
| **Downstream & Memory** | **[TDD Orchestrator](skills/tdd-orchestrator/SKILL.md)** (`tdd-orchestrator`) | Enforces `RED → GREEN → REFACTOR` and coordinates test-first implementation. |
| **Downstream & Memory** | **[Run Downstream](skills/run-downstream/SKILL.md)** (`run-downstream`) | Validates intake and workspaces, guides architecture and route choices, and reconciles evidence. |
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
