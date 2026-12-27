# Phase 05 — Assessment

Apply the [phase contract](../phase-contract.md). Require at least one candidate and a decision objective. Use supplied constraints, contracts, trade-offs, uncertainty and dependency evidence.

1. Compare candidates against the objective and known quality trade-offs. Record the basis of each supported rating. Mark unsupported ratings unknown.

| Dimension | Scale and meaning |
| --- | --- |
| Business value | `$`, `$$`, `$$$` for low, medium or high relative contribution |
| UX value and clarity | Rate impact and clarity separately as Low, Medium or High for affected personas |
| Effort | `E`, `EE`, `EEE` for increasing relative effort. Never infer calendar commitments or technical designs. |
| Feasibility confidence | Green for understood behavior and constraints, Yellow for bounded unknowns, Red for critical uncertainty |

2. Record functional and cross-initiative prerequisites. Classify uncertainties as Business (authority decision), UX (targeted validation) or Technical (refinement). Identify what evidence would reduce risk.
3. For Red or EEE candidates, compare splitting valuable outcomes, targeted experimentation and deferral. Return a grounded recommendation with affected IDs and unresolved trade-offs. Preserve unaccepted proposals as provisional.

## Result

Return `assessment` content per candidate with `value`, `ux_impact`, `ux_clarity`, `effort`, `confidence`, `basis`, `dependencies`, `risks` and `actions`. Complete when every requested candidate has a justified assessment or a specific evidence gap and consequential risks have a next action.
