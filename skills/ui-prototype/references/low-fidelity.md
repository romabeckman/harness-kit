# Low fidelity — wireframe or storyboard

[Back to the skill](../SKILL.md)

**Purpose:** Review screen structure, information hierarchy, control placement, and screen order before investing in visual detail.

## Rules

1. Use simple outlines, labeled blocks, and only enough placeholder content to make the layout understandable. Keep text readable; skip final branding, detailed assets, effects, and decoration.
2. Show only the states needed for the review. Represent alternate states as separate panels or annotated frames rather than implementing the transitions.
3. Deliver a static artifact by default. For a browser wireframe, use HTML/CSS without JavaScript. Draw controls as labeled, inert elements and clearly identify them as illustrative; do not present them as enabled buttons.
4. Add navigation between fixed frames only when the requester asks for a click-through. Add actual local behavior only when explicitly requested, and implement only that behavior. Neither exception increases the visual fidelity.
5. Before delivery, check that a reviewer can identify the main regions, controls, and status. For static output, verify that there are no working controls, timers, keyboard bindings, or application logic.

## Scope limits

- Cover the primary screen or the minimum set of frames needed to explain the structure or sequence. Add a state only if it changes what the reviewer needs to understand.
- Use placeholders and rough geometry. Show an outcome as a fixed example, not as something the user can produce by interacting with the default artifact.
- If a click-through is explicitly requested, allow only navigation between the prepared frames. If actual behavior is explicitly requested instead, confirm what must work if the scope is unclear; keep everything else static and keep the visuals rough.

## Prohibited

- Final branding, pixel-perfect recreation, detailed illustrations, decorative animation, or production component work.
- JavaScript, event handlers, keyboard bindings, timers, automatic transitions, calculations, or enabled-looking controls in a static wireframe.
- Treating the product's expected behavior as permission to implement it. A game screen does not authorize a game loop, scoring, or playable controls.

**Example — Game Boy–style Tetris:** Draw the handheld screen outline, a grid with a few fixed blocks, a score placeholder, a next-piece area, and labeled controls. If useful, show a second static game-over frame. Do not implement gravity, movement, rotation, line clearing, or scoring by default.
