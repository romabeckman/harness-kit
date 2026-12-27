---
name: local-memory
description: Resolve, validate, and persist local checkout links between source projects and Business Memory. Use for workspace discovery or authorized cache setup. Business scope and technical documentation belong to their respective memory skills.
---

1. Determine the authorized entry root. For Business Memory setup, use the directory where the user started the coding assistant. From a subfolder, resolve the nearest owning project inside the authorized workspace. Ask when multiple project roots fit.
2. Select an operation and run the command in the [cache contract](references/cache.md). For `link`, pass the actual project checkout as the positional root and the common workspace as `--entry-root`, so the reverse path is saved in the workspace cache. Use the workspace as the project root only when the workspace itself is the project being linked. Resolve a project pointer first, then authorize and verify the pointed root before following it.
3. For missing or conflicting paths, request only the affected root or project. Use a canonical project record when available. Its absence does not block a local link: ask the operator to confirm a valid `project:<id>` from the checkout identity, then save only the local mapping. Do not create a Business Memory project record unless separately requested. Ask when checkout identity is inconclusive. Use only authorized locations.
4. Report resolved paths, unresolved links and changed files. Consult [Business Memory](../business-memory/SKILL.md) for federation records and actor policy. A cache is a location hint with no execution authority.
