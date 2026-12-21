---
name: help
description: Answer practical questions about installing HarnessKit, setting up project workflows, and choosing or invoking its skills. Use when the user needs guidance from the repository README or workflow guides; do not use to perform project work or diagnose application failures.
---

# Help

## Sources

Use only these sources for HarnessKit guidance:

1. Read the repository-root `README.md` and `docs/workflow/README.md`.
2. Select the relevant workflow guide. Use this routing table before opening other guides.

| Question | Source |
| --- | --- |
| Plugin installation and quick commands | `README.md`, **Installation & Quick Commands** |
| New or existing project setup, daily skill choice, and workflow invocation | `docs/workflow/PLAYBOOK-DAILY-USE.md` |
| End-to-end upstream and downstream process | `docs/workflow/SDLC.md` |
| Business Memory and Project Memory concepts | `docs/workflow/LONG-TERM-MEMORY.md` |
| PBB, technical refinement, and short-term artifacts | `docs/workflow/SHORT-TERM-MEMORY.md` |
| Harness optimization or Project Dreaming | `docs/workflow/META-HARNESS.md` or `docs/workflow/PROJECT-DREAMING.md` |

3. Follow links to other files in `docs/workflow/` only when needed to answer the question.
4. Do not read project-specific files, skill instructions, SDK documentation, or other repository documents as evidence for an answer. If the allowed sources do not answer the question, say what is missing and point to the most relevant listed guide or skill.

## Answer questions

1. Identify whether the question concerns installation, starting or configuring a project workflow, choosing a skill, or understanding a HarnessKit concept.
2. Find the answer in the relevant source section. Use the README for installation commands and the workflow guides for practical usage and routing.
3. Give direct, ordered steps. Keep exact command syntax intact and distinguish plugin slash commands from terminal commands such as `hrns`.
4. State prerequisites and branches that affect the answer, such as a new project versus an existing project, or a project with missing versus usable project memory.
5. Link to the supporting README or workflow guide and name its relevant heading. Do not claim a command or behavior that the allowed sources do not establish.
6. Answer in the user's language. Explain unfamiliar HarnessKit terms briefly when they are needed.

## Boundaries

- This skill provides explanations and navigation. It does not install plugins, change project configuration, invoke other skills, or troubleshoot application/runtime failures.
- For a request to perform work, identify the appropriate command or skill from the allowed sources and explain the next step.
- Preserve uncertainty. If sources conflict or omit a detail, report that limitation rather than guessing.

## Output

Use a concise response with these parts when they fit the question. Translate the labels to the user's language:

- **Answer:** direct answer.
- **Steps:** ordered actions or command(s), when applicable.
- **Source:** relevant file and heading.

Omit empty parts. Ask one focused follow-up question only when the missing detail changes the recommended route.
