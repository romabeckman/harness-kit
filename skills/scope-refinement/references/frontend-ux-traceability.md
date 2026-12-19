# Frontend UX traceability

Apply to selected frontend work with a reviewed prototype or approved UX baseline. Backend-only changes and frontend work without an applicable reviewed source use the standard gates.

## Source intake

1. Resolve the source for the selected PBIs. Read the prototype README and its linked structural spec from the Business Memory attachment referenced by the change. When the only authorized source is a local PBB package, resolve the README from that package. Inspect the linked prototype entry point when the structural detail is insufficient. Record source locator, revision or local availability, fidelity, behavior level and review scope.
2. If review evidence exists but there is no structural spec, derive one with [read-ui-prototype](../../read-ui-prototype/SKILL.md) before writing frontend specs when the source is accessible. Carry over the original review scope. If a source is unavailable, record the gap and affected obligations. Continue independent scope under the existing partial intake rules. Keep affected work in planning when a required UX obligation cannot be established.
3. Distinguish approved structure and interactions from sample copy, simulated data, decorative details and unresolved decisions. Enforce visual details only at the approved level of fidelity.

## Specification

- In the frontend 003, add a **Reviewed UX Coverage** table with columns `UX ID | Source and approved element | Disposition | Tactical element and task ID | 004 scenario ID or reason`. Assign stable IDs within the feature. Cover applicable hierarchy, field grouping, states, transitions, feedback and return paths. Use `Preserved`, `Adapted`, `Excluded` or `Unresolved`.
- For `Preserved` and `Adapted`, include an observable task acceptance criterion and a matching 004 scenario. Give each adaptation a rationale and identify the behavior it preserves. If the adaptation changes the approved outcome or an explicit constraint, mark it unresolved pending authority. Use `Excluded` only with source-backed scope or review evidence. For `Unresolved`, name the decision or evidence required.
- In the frontend 004, reference each applicable UX ID in its Given/When/Then scenario. Describe what the person sees or can do at the affected state. If a confirmation must show an identifier returned by the backend, use a fixture that differs from the initial UI default. Assert the rendered value so a hardcoded label cannot pass.

## Planning and review

- **Planning:** Compare the 003 table against the approved source and the 004. Check that every applicable obligation has a supported disposition and that task and scenario references resolve. A missing reference or unresolved required obligation fails planning for the affected work. Record the source, UX ID and gap. Use the existing authorized partial intake path for independent work.
- **Review:** Verify applicable 004 UX scenarios against the rendered interface in its normal entry point. Record the environment, scenario IDs and observed results. A rendering-capable test can serve as evidence for the states and transitions it exercises. Source inspection, state-only unit tests and raw HTTP checks do not establish rendered behavior. A mismatch or unavailable required evidence leaves UX review unsatisfied. Record the finding for the existing verdict and rework rules. Skip this check when the contract is not applicable.
