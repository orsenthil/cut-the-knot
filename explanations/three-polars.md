---
game: "Drag the blue point A or red point B so one lands on the other's line, and watch both lines lock into place at once. There is nothing to win or lose."
howToPlay: Drag points A, B, the circle center O, or the rim point R — or focus any point and use the arrow keys. Tick Show names to toggle labels, or press Reset to start again.
---

From any point `A` outside a circle, the two tangents touch the circle at `C` and `D`, defining a line `CD`. Do the same from a second point `B` to get line `EF`. Whenever `B` steps onto line `CD`, line `EF` swings right onto `A` — an instance of [La Hire's theorem](wiki:Pole_and_polar) on poles and polars.

## Poles and polars

Place the origin at the circle's center `O` and let the radius be `r`. Every point `P &ne; O` (its *pole*) has an associated straight line (its *polar*), defined by the symmetric [dot-product](wiki:Dot_product) equation:

> `P &middot; X = r&sup2;`

This line is perpendicular to ray `OP` and crosses it at the foot `H` with `|OH| &middot; |OP| = r&sup2;` (the inverse of `P` in the circle). When `P` lies outside the circle, a tangent `PT` makes a right triangle `OTP` with `|OT| = r`, so `P &middot; T = |OP| &middot; r cos(&ang;POT) = r&sup2;`. That proves both tangency points satisfy the equation: for an exterior point `A`, the chord of contact `CD` is literally the polar of `A`. When `A` sits right on the circle, `C` and `D` merge into `A` and the polar becomes the tangent line at `A`.

## Why the coincidence is symmetric

Because the dot product is symmetric (`A &middot; B = B &middot; A`), the condition for `B` to lie on the polar of `A` is `A &middot; B = r&sup2;`, which is the exact same equation as the condition for `A` to lie on the polar of `B`. Even when neither point lies on the other's polar, their perpendicular distances stay locked together by the same numerator:

> `dist(B, CD) &middot; |OA| = dist(A, EF) &middot; |OB| = |A &middot; B &minus; r&sup2;|`

So one distance hits zero if and only if the other hits zero — not only for exterior points where tangents exist, but in the general form of La Hire's theorem for any two points `A, B &ne; O`, inside or outside the circle.

## What the logic test checked

Every claim on the original page was verified against an independent trigonometric and dot-product transcription: tangency points across 100 configurations, perpendicularity of radii and tangents, equality of the chord of contact `CD` with the analytic polar, La Hire's reciprocity in both directions across 60 exterior configurations, the general theorem for interior and boundary points, the tangent fallback when `A` lies on the circle, and the exact distance-ratio identity above. All claims held.

:::tip
Drag `B` slowly across the blue line `CD` until both lines turn green — then drag `R` to grow or shrink the circle and watch how quickly both lines drift apart together.
:::
