# Phase 1: Memory Type Selection

Execute this phase first before collecting repository paths, scanning files, or writing anything.

## 1. Mode Routing

```text
IF autonomous mode (invoked by autonomous-orchestrator, SDK bootstrap, or explicit autonomous request):
    Resolve target from caller input without pausing:
      - `project` when explicitly requested or when invoked with `projects_missing_docs` / single-project bootstrap scope.
      - `business` (or `both`) when explicitly requested with `businessRoot` and `sourceProjects`.
    IF target is missing or ambiguous:
      STOP without scanning or writing; report the unresolved target to the caller.
    ELSE:
      Advance to Phase 2.
ELSE (interactive mode — default):
    IF the user already named `project`, `business`, or `both` explicitly:
      Confirm the selected type, its focus, and its storage boundary concisely, then advance to Phase 2.
    ELSE:
      Present the guided explanation and selection question below, then STOP and wait for the user's reply.
```

## 2. Interactive Explanation & Selection Prompt

NEVER silently default to `project` in interactive mode. Localize the explanation and question to the user's language while keeping canonical identifiers (`project`, `business`, `project-memory`, `business-memory`, `docs/`, `00`–`05`) clear.

### Required Points to Explain

Instruct the user on both options and highlight their differences using the facts below:

| Dimension | `project` (Project Memory) | `business` (Business Memory) |
| --- | --- | --- |
| **Focus** | Single software project / codebase | Business domain and product(s) across one or more projects |
| **What it captures** | Stack, architecture (`adr/ARCHITECTURE.md`), test strategy (`adr/TESTS.md`), features (`feature/`), and local project business intent (`business/intent.md`) | Strategy, glossary, capabilities, business rules, cross-service processes, product specs, system landscape, contracts, and project federation |
| **Where it lives** | Inside the software repository at `<projectRoot>/docs/` (`README.md`, `.digest.md`, `.graph.json`, `business/`, `adr/`, `feature/`) | Dedicated independent repository at `<businessRoot>/` (`00`–`05`, `AGENTS.md`, `README.md`, `.digest.md`, `.graph.json`) — **never** inside `<projectRoot>/docs/` |
| **Owning skill** | `project-memory` | `business-memory` (+ `local-memory` for local checkout links) |
| **Authority model** | Technical and feature knowledge grounded in the repository's code, tests, and local docs | Separates authoritative business docs (`documented`) from code-inferred behavior (`observed` / `hypothesis`); code never self-approves business rules |
| **When to choose** | Onboarding, documenting, or repairing technical memory for one specific software repository | Building or reconstructing shared business/domain knowledge across services/products or connecting upstream and downstream workflows |

Include one brief practical note:
- If the user eventually needs both, starting with `project` per repository gives `business` memory verified project context to reuse (or the user can explicitly request `both`).

### Closing Question & Stop Gate

- Ask **one direct question**: which memory type to set up now — **`project`** or **`business`**?
- Do **NOT** ask for `projectRoot`, `businessRoot`, or `sourceProjects` in Phase 1; collect type-specific paths in Phase 2 after the user chooses.
- **STOP** and wait for the user's answer.
- If the user asks a follow-up question or gives an ambiguous reply, clarify the difference and keep Phase 1 open until a clear choice is made.

## 3. Exit Condition

- Target memory type is explicitly resolved (`project`, `business`, or caller-specified `both`).
- Zero files were scanned, created, or modified during Phase 1.
