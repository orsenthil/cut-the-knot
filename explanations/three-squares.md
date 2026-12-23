---
game: Explore three equal squares side by side to see how the two smaller bottom angles add up to the third. There is nothing to win or lose.
howToPlay: Tick Show names, Show angles and Hint to reveal the corner labels, matching angle arcs and the extra row of squares that completes the proof, or press Reset to start clean.
---

Place three equal unit squares in a row to make rectangle `ABCD`, with bottom grid points `F` and `E`, and draw diagonals from `B` to `D`, `F` and `E`. Since `BE` is the diagonal of one square, `∠BEC = 45°`. Remarkably, the other two angles add up to that exact same `45°`:

> `∠BDC + ∠BFC = ∠BEC = 45°` &nbsp; or &nbsp; `arctan(1/3) + arctan(1/2) = arctan(1)`

Equivalently, all three angles together make a right angle: `arctan(1) + arctan(1/2) + arctan(1/3) = π/2`.

## The second-row proof (the Hint)

Tick *Hint* to attach a second row of three squares underneath, bringing in point `K` directly below `E`. From `K` to `B` goes right `1` and up `2`; from `K` to `D` goes left `2` and up `1`. Those two vectors have the same length `√5` and dot product `(1)(−2) + (2)(1) = 0`, so `△BKD` is a right [isosceles triangle](wiki:Isosceles_triangle) with `∠BKD = 90°` and base angles `∠BDK = ∠DBK = 45°`. Meanwhile, right triangles `△DEK` and `△FCB` both have legs `2` and `1`, so they are congruent and `∠CDK = ∠BFC`. Therefore `∠BDC + ∠BFC = ∠BDC + ∠CDK = ∠BDK = 45° = ∠BEC`.

## Trigonometry and similar triangles

The [arctangent](wiki:Inverse_trigonometric_functions) addition formula gives an algebraic proof in one line: with `tan α = 1/3` and `tan β = 1/2`,

> `tan(α + β) = (1/3 + 1/2) / (1 − (1/3)(1/2)) = (5/6) / (5/6) = 1`

There is also a purely geometric proof without adding any squares: in `△BDE` and `△FEB`, the side lengths are `(DE, BE, BD) = (2, √2, √10)` and `(BE, EF, BF) = (√2, 1, √5)`. Every ratio is `√2`, so `△BDE ~ △FEB` are [similar triangles](wiki:Similarity_(geometry)). That gives `∠FBE = ∠BDC = α`, and by the [exterior angle theorem](wiki:Exterior_angle_theorem) on `△FEB`, `∠BEC = ∠FBE + ∠BFE = α + β`.

## A general identity from the 3–4–5 triangle

Hasan Unal generalized the identity to any positive numbers `x, y` on the unit circle `x² + y² = 1`:

> `arctan((1 − x) / y) + arctan((1 − y) / x) = π/4`

Plugging in the `3–4–5` right triangle (`x = 3/5`, `y = 4/5`) gives `(1 − x)/y = 1/2` and `(1 − y)/x = 1/3`, recovering the three-squares identity. (Note: the original cut-the-knot page has a small misprint in this proof, writing `α = (1 − y)/x` instead of `tan α = (1 − y)/x`.) A companion identity on the page is `arctan(1) + arctan(2) + arctan(3) = π`. The logic test verifies every identity and triangle property here to floating-point precision.

:::tip
Tick *Show angles* first, then toggle *Hint* on and off: watch the double arc at `F` reappear at `D` right beside the single arc, filling the `45°` corner of right isosceles triangle `△BKD`.
:::
