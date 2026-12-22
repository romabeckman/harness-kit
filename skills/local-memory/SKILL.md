---
name: local-memory
description: Resolve, validate, and persist local checkout links between source projects and Business Memory. Use for workspace discovery or authorized cache setup. Business scope and technical documentation belong to their respective memory skills.
---

1. Determine the authorized entry root. For Business Memory setup, use the directory where the user started the coding assistant. From a subfolder, resolve the nearest owning project inside the authorized workspace. Ask when multiple project roots fit.
2. Select an operation and run the command in the [cache contract](references/cache.md). Resolve a project pointer first, then authorize and verify the pointed root before following it.
3. For missing or conflicting paths, request only the affected root or project. Confirm the expected federated ID and checkout identity from the project record and repository evidence before linking. Ask the operator when identity is inconclusive. Use only authorized locations.
4. Report resolved paths, unresolved links and changed files. Consult [Business Memory](../business-memory/SKILL.md) for federation records and actor policy. A cache is a location hint with no execution authority.
