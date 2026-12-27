# TASK
Run `harness-kit:memory-setup` in autonomous mode for each project listed under
`projects_missing_docs`. Assess each project independently using its own
sources and write the resulting documentation to its own `docs/` directory.

Recheck `docs/.digest.md`, `docs/.graph.json`, and `docs/business/intent.md`
before setup. Skip a project if all three now exist. For the remaining
projects, follow the skill through discovery, construction, and validation.
Use the implementation scope as planning context and distinguish planned
work from behavior supported by current evidence.

Proceed without approval prompts and return the skill's final outcome,
including blockers or remaining coverage gaps per project. When `<scope_ref>`
is present, read the referenced PBB.md and follow its index to any linked document you need.
{{*scopeSection}}

<projects_missing_docs>
{{*missingDocsPaths}}
</projects_missing_docs>
