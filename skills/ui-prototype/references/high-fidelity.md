# High fidelity — polished prototype

[Back to the skill](../SKILL.md)

**Purpose:** Review how closely the selected screens match the intended visual experience, including hierarchy, legibility, branding, and component states.

## Rules

1. Use the supplied visual references, design-system tokens, and assets for the screens in scope. Use representative content at realistic lengths. Mark unavailable or approximated assets; do not present them as approved.
2. Refine spacing, typography, color, and component states. Add responsive variants or motion only when relevant to the review. Visual polish does not require expanding the number of screens or implementing each edge case.
3. Keep visual reviews static. For flow reviews, use a focused script with prepared transitions and outcomes. Label simulated responses even when they look like the intended product.
4. Implement actual local behavior only when the requester explicitly asks to exercise it. Do not add a real backend, persistence, integrations, or broader functionality merely to make the artifact look finished.
5. Before delivery, compare the screens with the supplied visual references and inspect the states in scope. If a scripted path or functional behavior was requested, verify that path or behavior separately and state what was not implemented.

## Scope limits

- Match the visuals of the agreed screens, states, and viewport variants, not the entire product. Where the reference is missing, approximate transparently rather than extending the scope to reconstruct it.
- For scripted review, simulate only the selected journeys and responses. For functional review, implement only the expressly requested behavior using local state and fictional data. List unsupported paths and simulated outcomes in the handoff.
- Verify the dimensions actually in scope: visual match, scripted navigation, or requested behavior. Do not present visual review as verification of anything else.

## Prohibited

- Adding unrequested features, complete edge-case coverage, or a full implementation because the visual artifact looks finished.
- Connecting live authentication, payment, analytics, or other services; using production data or credentials; changing production code; or deploying the prototype.
- Passing fabricated assets off as approved, simulated outcomes off as real, or claiming production readiness or compliance based on prototype polish.

**Example — Game Boy–style Tetris:** Polish the handheld frame, LCD treatment, pixel typography, labels, and selected title, gameplay, and game-over screens. Prepared transitions can demonstrate the presentation, but the game remains non-playable unless the requester asks to play it or test its mechanics.
