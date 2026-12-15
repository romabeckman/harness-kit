# Medium fidelity — styled prototype

[Back to the skill](../SKILL.md)

**Purpose:** Review the layout with representative content, evaluate component choices, or walk through the main journey before final visual polish.

## Rules

1. Use consistent spacing and typography, recognizable components, and representative fictional copy and data. Make the visual hierarchy clear without requiring final branding, pixel-perfect assets, or custom effects.
2. Include the main screens and only the supporting states needed for the review. Do not fill in unrelated screens or edge cases.
3. Keep visual reviews static. For flow reviews, link prepared screens or switch between fixed states; do not calculate outcomes from application rules. Identify controls that work in the scripted path and controls that are illustrative.
4. Do not add a rules engine, persistence, or integrations by default. If the requester explicitly asks to test actual behavior, implement only that part locally. A scripted click-through is not a request for actual behavior.
5. Before delivery, verify that the layout works with representative content. If scripted, walk the prepared path and identify which transitions and outcomes are fixed.

## Scope limits

- Cover the agreed primary flow and only the alternate states necessary for the review. Prefer a small set of representative components and fictional examples over an exhaustive screen or state catalog.
- For a scripted flow, limit behavior to transitions between prepared states. Inputs may illustrate a form or trigger a prepared state, but must not determine a business or game outcome. Identify any preselected success or error response as simulated.
- If actual behavior is explicitly requested, implement only the local behavior needed for the review. Keep all other screens and outcomes static or scripted.

## Prohibited

- Expanding into a final-brand, pixel-perfect recreation or building a reusable production component library as part of the prototype.
- Adding unrequested calculations, validation rules, game mechanics, or branching based on user data to a scripted demo. Do not make a fixed result look like real processing.
- Adding real service calls, production data, or durable business records. The demo is not a production integration test.

**Example — Game Boy–style Tetris:** Use a green monochrome palette, pixel-style blocks, a next-piece preview, and representative ready, in-game, and game-over screens. In a scripted demo, Start can open a prepared gameplay screen and the next step can show a fixed end state. Pieces do not fall and the score is not calculated unless those behaviors were requested.
