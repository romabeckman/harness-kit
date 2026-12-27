# Compare a reference and candidate

1. Identify both sides, the requested review goal, supplied fidelity target and authorized deviations. Do not assign an approval threshold. If no target is supplied, report differences descriptively.
2. Match corresponding screens, states and nested containers by evidence, not file order. Compare equivalent viewports, scale, content and interaction conditions. When conditions differ, report what remains comparable and isolate uncertainty. Never compare storyboard spacing to live application spacing.
3. Apply the [evidence rules](../SKILL.md#visual-evidence) independently to both sides. Check composition, hierarchy, alignment, sizing, typography, colors, spacing, assets, nested responsive behavior, visible content and demonstrated interactions. Do not claim visual parity from source declarations alone.
4. Record one row per material finding with both locators and evidence types. State the reference and candidate values. Quantify a delta only for comparable measurements. Identify an absent or extra element only when the corresponding region and state are fully inspectable.
5. Assign exactly one finding status.

| Status | Condition |
| --- | --- |
| `match` | Equivalent within the observed scope and any explicitly supplied tolerance |
| `difference` | Comparable evidence demonstrates a discrepancy without a matching authorization |
| `authorized_deviation` | A supplied decision explicitly permits this discrepancy for the reviewed scope. Cite that decision. |
| `unverified` | A required observation, equivalent condition or source region is unavailable. Include the gap marker and limitation. |

6. Summarize coverage separately from findings. Coverage is `none` when nothing requested can be compared, `partial` when some requested checks remain unverified, otherwise `complete`. Complete coverage can include differences. Never convert a finding into an approval, product rule, implementation task or numerical similarity score.

Example: a reference image shows a modal open and the candidate only shows its closed state. The modal layout is unverified. A missing modal cannot be established from these views.
