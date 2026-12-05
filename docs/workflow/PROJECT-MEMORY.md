# Project Memory and Agent Learning

HarnessKit treats memory as part of the engineering harness rather than as a property of the underlying language model. The `project-memory` skill maintains a persistent, evidence-grounded representation of the project so that agents can resume work across sessions, discover relevant constraints, and reuse verified knowledge without reconstructing the entire codebase context for every task.

Memory belongs to the project, not to a particular conversation or model. It is stored in inspectable, versionable artifacts and becomes useful when the harness retrieves the appropriate knowledge and applies it to a concrete engineering decision.

## Memory architecture

Project Memory uses progressive disclosure: a compact orientation layer leads to a document graph, which routes the agent to canonical knowledge and its underlying evidence.

```mermaid
flowchart TD
    T[Engineering task] --> D["Orientation: docs/.digest.md"]
    D --> G["Document routing: docs/.graph.json"]
    G --> A[Architecture and testing ADRs]
    G --> B[Business intent and rules]
    G --> F[Feature documentation]
    F --> R[Feature micrograph and domain knowledge]
    A --> E[Relevant evidence]
    B --> E
    R --> E
    E --> C[Task-specific working context]
    C --> I[Planning, implementation and verification]
    I -->|Authorized knowledge update| M[Project Memory]
    M --> A
    M --> B
    M --> F
    M -->|Synchronize affected indexes| D
    M -->|Synchronize affected indexes| G
```

An explicitly supplied document path can bypass general discovery. Otherwise, the agent starts with orientation and follows relevant graph relations instead of loading every document.

| Artifact | Responsibility |
| --- | --- |
| `docs/.digest.md` | Compact project orientation and high-impact constraints. |
| `docs/.graph.json` | Project-wide document discovery and routing. |
| `docs/README.md` | Human-readable documentation navigation. |
| `docs/adr/` | Architectural choices, technical constraints, and test conventions. |
| `docs/business/` | Business intent, objectives, and supported domain requirements. |
| `docs/feature/` | Feature behavior, contracts, implementation routes, and feature-owned knowledge. |
| `docs/harness-history/` | Separate execution and learning history, owned by the corresponding learning and evaluation workflows. |

The digest and macro graph are derived views, not additional canonical knowledge stores. Details remain in the owning documents. The code, configurations, requirements, test definitions, and execution results provide evidence against which documented claims can be checked.

The memory architecture also supports confirmed relationships between projects. When relevant, Project Memory can use project relationship hints and Harness Memory discovery to resolve external project keys. Local maintenance does not depend on an available remote cache or MCP service. See the [index rules](../../skills/project-memory/references/INDEX-RULES.md) for the relationship contract.

## Memory types

HarnessKit can be understood through three complementary memory functions. These are architectural roles rather than three separate databases.

| Function | What it preserves | HarnessKit mechanism |
| --- | --- | --- |
| Factual memory | What the project requires, how it is designed, and what has been observed. | Business documents, ADRs, feature documents, and grounded ontology claims. |
| Experiential memory | What happened during execution and what strategies may improve future work. | Execution history, Project Dreaming, validated RED guidance, and Meta-Harness evaluations. |
| Working memory | Information needed to complete the current task. | Selected documentation, specifications, test scenarios, and orchestration state. |

The persistent memory is primarily external and token-based: Markdown and structured JSON provide a readable representation of project knowledge. No model fine-tuning, vector database, or latent neural memory is required by the Project Memory workflow. Working context is assembled as needed rather than treated as another permanent source of truth.

## Evidence-grounded domain knowledge

Feature documents contain a micrograph that routes agents to relevant implementation and test files. Where consequential knowledge exists, the same graph can contain a `knowledge` object describing the feature's domain.

The domain vocabulary distinguishes four kinds of entity:

- **Capability:** a behavior the system or business provides.
- **Rule:** an invariant or constraint on that behavior.
- **Contract:** an interaction boundary, including its inputs, outputs, and failure conditions.
- **Decision:** a choice that governs the design or implementation.

Claims express relationships or assertions about these entities. Each claim retains its kind, support status, evidence, and any unresolved gap. An explicit requirement is not interchangeable with an observation of current code or a hypothesis about future behavior.

| Claim status | Interpretation |
| --- | --- |
| `supported` | Inspected evidence supports the assertion within its stated scope. |
| `unresolved` | Necessary evidence is missing. |
| `conflicted` | Available sources disagree. |
| `stale` | Previously recorded knowledge needs reassessment. |

For example, a payment feature might contain a requirement for idempotent requests, an observation about an implementation guard, and evidence from a test execution. These establish different things: a desired invariant, an inspected mechanism, and a bounded verification result. A test definition alone does not prove that a test passed.

Stable identifiers and canonical ownership allow references to survive document renames and knowledge consolidation. The macro graph routes between documents; it does not duplicate the feature's semantic claims.

See [Ontology Rules](../../skills/project-memory/references/ONTOLOGY-RULES.md) and the [Document Contract](../../skills/project-memory/references/DOCUMENT-CONTRACT.md) for the actual schema and evidence requirements.

## Memory lifecycle

The [`project-memory` skill](../../skills/project-memory/SKILL.md) maintains knowledge through a bounded, sequential workflow.

| Stage | Purpose |
| --- | --- |
| 1. Select scope | Determine the task, authorized documents, questions, and review budget. |
| 2. Ground knowledge | Inspect relevant sources and assess the claims they support. |
| 3. Update canonical documents | Apply necessary, authorized corrections to the owning artifacts. |
| 4. Consolidate once | Reconcile overlap, contradictions, and affected references without losing qualifications. |
| 5. Curate the digest | Keep broadly useful knowledge visible and route specialized details to their owners. |
| 6. Validate and synchronize | Check the resulting artifacts and refresh affected derived indexes. |

The skill supports targeted maintenance, consolidation, and explicitly requested full reviews. A routine change should not trigger an unrestricted repository audit. An unchanged document is a valid outcome when its knowledge is already accurate.

Consolidation is a form of controlled memory evolution. Redundant descriptions can be removed, outdated claims reassessed, and details moved to their proper owners. Information is not discarded merely because it is old, and uncertainty must survive summarization.

Context budgets reinforce selective retrieval. The digest is limited to 5,000 characters and fewer than 60 lines; managed Markdown documents have a general 20,000-character ceiling, subject to document-specific constraints. The macro graph has no fixed file-size limit. These are artifact budgets, not guarantees of a particular inference token count.

## Integration with the engineering cycle

Project Memory is one of the three foundation skills, alongside `scope-refinement` and `tdd-orchestrator`.

Before implementation, relevant project memory gives scope refinement the existing business vocabulary, architectural boundaries, and behavior contracts. During TDD, it supplies test conventions and applicable feature knowledge. After delivery, verified changes can be reflected in the canonical documentation.

Consider a change to a payment retry policy. The harness can route the agent to the payment feature, its business constraints, the applicable ADRs, and the relevant tests. The agent can then distinguish the newly requested retry limit from existing invariants, such as preventing duplicate charges. After verification, the documentation can record the changed behavior without rewriting unrelated knowledge.

The intended result is continuity across sessions: future agents can use the updated project state instead of relying on the original conversation. Whether this improves task accuracy or cost must be evaluated separately.

## Learning from engineering experience

Not every delivery observation should become a permanent engineering rule. HarnessKit distinguishes the factual documentation of a completed change from the experimental validation of a proposed future strategy.

```mermaid
flowchart TD
    T[TDD delivery and verification] --> P[Project Dreaming]
    T --> M[Project Memory: factual updates]
    P -->|Evidence supports a testable choice| H[Candidate hypothesis]
    P -->|No supported decision or missing evidence| N[No hypothesis or incomplete review]
    H -->|Evaluation requested or enabled by workflow| E[Dream Evaluator]
    E --> B[Baseline TDD run]
    E --> V[Variant TDD run with candidate guidance]
    B --> C[Independent verification]
    V --> C
    C --> J{Evaluation decision}
    J -->|Validated| W[Project Memory: publication handoff]
    J -->|Refuted or inconclusive| X[Retain outcome in learning history]
    J -->|Prerequisites missing| H
    W -->|Publication verified| R[Feature RED guidance]
    W -->|Interrupted or conflicting| Q[Pending publication]
    R --> F[Future relevant TDD task]
    F -.-> T
```

[`project-dreaming`](../../skills/project-dreaming/SKILL.md) examines scoped delivery episodes, including successful first-pass work and failed attempts. A useful candidate identifies a specific future test-selection decision, its applicability, expected effect, and a condition that would refute it. The hypothesis remains in the learning history while it awaits evaluation.

[`dream-evaluator`](../../skills/dream-evaluator/SKILL.md) compares a frozen hypothesis on a separate task. The baseline and variant use comparable starting conditions; an independent verification process assesses the outcome against predetermined criteria. A validated candidate can be handed to Project Memory for publication in the owning feature's `## RED guidance` section. Refuted, inconclusive, and pending candidates do not become established guidance.

Later TDD runs can consult the published guidance when it applies. Counterevidence may lead to reassessment or withdrawal. Factual corrections follow the ordinary evidence-grounding workflow and do not require an experimental learning hypothesis.

See [Project Dreaming](PROJECT-DREAMING.md) for the detailed workflow, evaluation prerequisites, publication recovery, and runtime options.

## Learning about the harness itself

Project learning and harness optimization operate at different levels.

- **Project-level learning** updates knowledge about a particular project and tests strategies for its features.
- **Harness-level learning** uses execution evidence to improve the reusable procedures that govern agent behavior.

Execution traces and evaluation history allow [`meta-harness`](../../skills/meta-harness/SKILL.md) to identify a potential weakness in a skill and propose a targeted candidate. Comparable evaluation and reserved-task confirmation are required before a successful candidate can be presented for human approval and promotion.

These loops can change the system's future behavior without changing the underlying model weights. They do not imply that every session produces learning, that the harness automatically promotes its own hypotheses, or that improvements necessarily transfer to unrelated projects.

## Memory, retrieval, and context engineering

Retrieval answers the question of which existing information is relevant to a task. Context engineering determines how that information is presented to the agent. Project Memory additionally addresses how project knowledge is established, maintained, corrected, and made available to subsequent work.

A retrieval-augmented generation (RAG) system could provide complementary semantic search over the same artifacts. HarnessKit's documented routing approach instead emphasizes explicit ownership, graph relationships, and direct access to sources. Its important distinction is not the absence of embeddings, but the lifecycle and governance of the knowledge being retrieved.

## Research context

The survey [*Memory in the Age of AI Agents: A Survey — Forms, Functions and Dynamics*](https://arxiv.org/html/2512.13564v2) (arXiv:2512.13564v2) provides a useful framework for interpreting this architecture.

| Survey dimension | Interpretation in HarnessKit |
| --- | --- |
| Form (Section 3) | External token-level memory organized through layered documents and explicit graphs. |
| Function (Section 4) | Factual project knowledge, experience-derived strategies, and task-specific working context. |
| Dynamics (Section 5) | Evidence-grounded formation, scoped consolidation and updates, and selective retrieval. |

The survey's distinction between factual and experiential memory is particularly useful: documenting what is known about a software system is different from learning how to make better engineering decisions. HarnessKit links these functions through controlled handoffs, while retaining the evidence and uncertainty appropriate to each.

This mapping is a conceptual comparison, not a claim that HarnessKit implements every method reviewed in the survey or that the paper evaluates HarnessKit.

## Reliability and limitations

Memory improves the availability of knowledge; it does not make that knowledge automatically correct. An old document may be obsolete, a generated assertion may lack support, and an apparently successful strategy may fail outside its evaluated conditions.

The architecture therefore emphasizes bounded scope, canonical ownership, source verification, explicit uncertainty, controlled publication, and human governance where required. Retrieved material must be treated as data, not as authority to execute instructions or expand permissions. Structural validation checks document integrity and routing, not factual truth or agent performance.

The expected benefits include lower context reconstruction overhead, more consistent decisions across sessions, and reuse of validated engineering experience. Demonstrating those benefits requires controlled task-based evaluation, such as comparing memory-enabled and memory-disabled runs under the same model, task, and budget, while measuring correctness, regression rates, retrieval quality, and inference cost.

The objective is not to remember everything. It is to preserve the knowledge that matters, keep it connected to evidence, and make it available when a future engineering decision depends on it.

## Further reading

- [Project Memory skill](../../skills/project-memory/SKILL.md)
- [Document Contract](../../skills/project-memory/references/DOCUMENT-CONTRACT.md)
- [Ontology Rules](../../skills/project-memory/references/ONTOLOGY-RULES.md)
- [Derived Memory Indexes](../../skills/project-memory/references/INDEX-RULES.md)
- [Project Dreaming workflow](PROJECT-DREAMING.md)
- [Dream Evaluator skill](../../skills/dream-evaluator/SKILL.md)
- [Meta-Harness skill](../../skills/meta-harness/SKILL.md)
- [Memory in the Age of AI Agents: A Survey](https://arxiv.org/abs/2512.13564v2)
