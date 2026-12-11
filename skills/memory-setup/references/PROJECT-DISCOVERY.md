# Project discovery

Use this read-only procedure before the macro proposal in both execution modes.
Keep one working inventory for discovery and the subsequent `project-memory`
review. Record paths relative to the target project. Exclude
`docs/harness-history/**` from traversal, searches, and reference lookups.

## 1. Determine the documentation baseline

Check the working tree before classifying missing documentation. In a Git
checkout inspect staged, unstaged, renamed, deleted, and untracked paths
within scope. From the project root use
`git --no-optional-locks status --short --untracked-files=all -- . ':(exclude)docs/harness-history/**'`.
If Git is unavailable, continue from disk and report that limitation.

Inspect the authorized contents of `docs/` before choosing a path. Include
hidden memory indexes and nested documents. Apply the cases per accessible
area and record any inaccessible areas separately.

| Evidence | Discovery path |
| --- | --- |
| Tracked documentation removed locally | Potential reconstruction. Review surviving documents and compare affected paths with the last committed version. |
| Existing documentation, including partial memory, legacy guides, or indexes alone | Broad review. Inventory what exists and independently discover missing capabilities. |
| Absent or empty `docs/`, or only assets, placeholders, or excluded content | Initial setup. Use the project sources in steps 2–5 to design the complete memory. |
| Access or listing failure | Record unknown coverage. Continue with accessible sources and defer writes that could overwrite unseen content. |

Resolve renames before treating paths as deleted. For reconstruction, inspect
available prior titles, IDs, responsibilities, and routes with read-only Git
queries. Treat historical content as leads to verify against current sources.
Identify proposed replacements explicitly. Preserve local deletions unless
reconstruction is authorized, including in autonomous runs. Never restore,
stage, or reset files during discovery. Keep independent work moving.

For a **broad review**, read `docs/.digest.md` and `docs/.graph.json` when
available. Compare them and `docs/README.md` with the actual files. Inventory
every scoped ADR, business document, and feature, including unindexed pages
and features without knowledge records. Record missing baselines, broken
routes, duplicate owners, and references to missing files. Continue from
the filesystem if indexes are missing or invalid.

Review other accessible project documentation under `docs/` as evidence only.
Record its scope and relevant decisions. Keep original guides in place and
propose canonical owners within the managed directories for supported gaps.

For **initial setup**, use the root README and available product requirements
alongside implementation evidence. Keep unknown business goals explicit.
Do not create directories, scaffolding, or indexes during discovery.

## 2. Map the repository and stack

List paths before loading file contents. Identify workspace manifests,
applications, services, packages, shared libraries, and deployment units.
For monorepos, map each in-scope component and its boundaries. Skip generated
output, vendored dependencies, and caches unless needed for a specific question.

Enumerate every immediate module or package under each discovered component
root, including shared infrastructure without public entrypoints. Reconcile
this list with workspace registrations. Keep each component path as a distinct
inventory key even when several components share a document.

Check manifests, build configuration, CI, test runners, and runtime configuration
for languages, frameworks, commands, and integration points. Distinguish configured
commands from verified execution results.

## 3. Identify architecture and capabilities

Follow startup, registration, and dependency wiring to locate responsibilities.
Confirm architectural patterns from observed relationships. Use directory
names as leads. Inventory public entrypoints for each applicable surface.

| Surface | Starting points |
| --- | --- |
| Backend | Registered routes, controllers, handlers |
| Frontend | Routes, screens, user actions |
| CLI or library | Commands, subcommands, public exports |
| Workers | Schedules, subscriptions, message handlers |
| Plugins | Manifests, skills, agents, commands |

Group related entrypoints by observable outcome. Trace a representative
flow per capability through validation, decisions, state changes, external
calls, results, and relevant failure paths. Check tests for behaviors missed
by the entrypoint inventory. Capture source paths and symbols for later use.

Compare surface directories and registrations against the component list.
Inspect unmatched controllers, commands, and handlers independently. Mark
uncertain reachability explicitly. Cross-check relevant local changes,
including new migrations and tests, for behavior missing from tracked sources.
Verify each cited change against its path, Git status, and file role before
summarizing. Count new tests, modified tests, and migrations separately.
Label work in progress and separate tested expectations from observed execution.

## 4. Reconcile evidence and dependencies

Work one domain at a time. Map shared responsibilities, upstream dependencies,
downstream consumers, and test coverage to candidate document owners. Record
the main reading routes between them. Keep external integrations distinct
from confirmed project relationships.

During broad review, compare each document's stated purpose, key claims,
and cited paths with the inspected implementation, tests, and requirements.
Record a disposition per document using the `project-memory` categories
unchanged, correction needed, unresolved, conflicted, or stale. Preserve
document and claim IDs, source locators, and both sides of disagreements.
Implementation alone cannot settle business intent. Flag overlapping owners
for consolidation and retain references until reconciled.

### Choose document boundaries

Keep responsibilities together when they serve one outcome and share rules
or a lifecycle. Cite the connecting flow for each grouping. Prefer separate
owners when each responsibility has its own outcome, rules or lifecycle,
and enough evidence to document independently. Link shared dependencies to
their canonical owner. A common directory or dependency alone is insufficient
to merge topics. Preserve existing owners where they fit and justify proposed
merges or splits against the `project-memory` document and size rules.

## 5. Check coverage before proposing

Build a coverage matrix from the source inventory before finalizing the
proposal. Use one row per component, plus rows for unmatched surfaces and
distinct behaviors that would otherwise disappear, including local changes.

| Component or surface | Capability | Evidence path or symbol | Document owner | Disposition or gap |
| --- | --- | --- | --- | --- |

Cross-check the inventories in both directions.

- Map each component, entrypoint group, and significant tested behavior to
  a capability, shared responsibility, explicit exclusion, or evidence gap.
- Map each capability to an existing or proposed owner. Flag missing routes
  and capabilities absent from existing documentation.
- Account for every reviewed document, including topics with no matching
  implementation. Check for planned behavior before classifying it as stale.

Compare the set of inventoried component paths with the component rows.
Investigate omissions within budget, then list any remaining unknowns.
Report counts of distinct components mapped, excluded with reason, and
unassessed against the total. Count extra surface rows separately. A complete
component count alone cannot establish functional coverage.

Carry these findings into the macro proposal and reuse them in construction.
Respect the `project-memory` review budget across both steps. Reopen changed
or conflicting evidence as needed. When the budget runs out, list unassessed
areas and their impact on coverage. Report partial coverage even if all
existing documents pass structural checks.
