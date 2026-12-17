# Paired evaluation (Mode A only)

Load this reference **only** for Mode A (`red-guidance`).

## 1. Freeze before evaluation

- Freeze `revision`, `applies_when`, `proposed_action`, `skip_when`, `prediction`, `refutation`, primary acceptance check, and any tie-breaking process gain before opening results.
- **Task selection (task-independent):** If an external distinct task is supplied, verify it differs from the origin. Otherwise, synthesize a self-contained verification task or fault-injection scenario scoped to the owning feature that directly exercises `applies_when`, `prediction`, and `refutation`.
- Include `>=1` in-scope case and `>=1` boundary (`skip_when`) case. Keep concrete prompts, starting fixtures, and reserved checks out of proposing-session/project history until freeze (case families may be open in pilot setups).

## 2. Pre-flight, isolation, and run

- **Isolation:** Start fresh baseline and variant sessions in separate isolated project copies with matched code, snapshot, ACs, specs, mode, model, effort, and budget (for read-only projects, stage in disposable roots; synthetic fixtures test workflow only—publication requires owning-feature evidence).
- **Orientation injection:** Add the candidate **only** in the variant's routed feature guidance; keep baseline unchanged and candidate out of the canonical feature. Check shared instructions/examples for candidate-equivalent advice before launch.
- **Reserved starting check (when RED detection is a criterion):** Run the reserved check in a separate copy of the starting snapshot before either arm starts. Confirm setup succeeds and the check fails at the target assertion for the expected reason; record snapshot, result, and locator. If invalid, fix/replace before launch (or mark target-failure comparison unavailable if still useful for other criteria).
- **Arm symmetry & discard rules:** Discard any pair where unrelated inputs differ, baseline sees the candidate, or either arm sees reserved checks.
- **Optional cost/time:** Choose a common unit and capture method before launch; measure arm start → first submission, separating Dreaming prep, reconciliation, and verification.

## 3. Independent verification & decision

- **Verifier checks:** An independent verifier runs identical checks on both **first submissions before rework**, checking actual test selection, RED command/output, final behavior, scope adherence, duplicate tests, lost coverage, and interactive vs. autonomous RED parity (mode fixed per pair).
- **Credit rules:** Credit known-failure detection only when the pre-flight check reproduced it and the arm's starting-snapshot RED reached that exact assertion. Record post-delivery replays separately as test-sensitivity evidence only.
- **Sanitized summary:** Record frozen digest/revision, task-set ID, distinct task IDs, setup/model/effort/budget, verifier IDs, per-case arm outcomes (`pass` | `fail` | `unknown`), early detections, boundary misuse, guidance decisions + refs/locators, controls, and comparison gaps. Aggregate approvals, detections, and misuse by arm (and total cost including Dreaming prep/reconciliation in variant total + cost/verified approval if complete; `0` approvals = undefined; missing cost makes only the cost criterion inconclusive).
- **Decision rules:**
  - **Validated:** `>=1` distinct task confirms predicted gain, controls pass, and scope holds (tied primary result requires a predeclared, observed process gain).
  - **Refuted:** in-scope counterexample, or tie satisfying frozen `refutation` → archive with evidence.
  - **Inconclusive:** missing/incomparable required evidence → record gap and next specific trigger.
