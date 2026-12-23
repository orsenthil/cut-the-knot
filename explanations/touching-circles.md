---
game: Drag the corners of the shape to see circles centered at each corner try to touch their neighbors all the way around. There is nothing to win or lose.
howToPlay: Drag any corner, or focus it and use the arrow keys. Change `N` to pick 3 to 40 corners, slide `r₁` when `N` is even, or press Reset for a fresh shape.
---

Place a circle at every corner of an `n`-gon so that each circle is [tangent](wiki:Tangent_circles) to its two immediate neighbors. Whether this is possible depends completely on the [parity](wiki:Parity_(mathematics)) of `n`, a result discussed by T. Beardon as the Mid-Edges Theorem.

## Why odd and even polygons split

Let `a₁, a₂, …, aₙ` be the side lengths of the polygon and `r₁, r₂, …, rₙ` be the signed radii of the circles. Pairwise tangency along every side gives the cyclic linear system:

> `r₁ + r₂ = a₁, &nbsp; r₂ + r₃ = a₂, &nbsp; …, &nbsp; rₙ + r₁ = aₙ`

Starting from `r₁`, the first `n &minus; 1` equations determine every other radius in turn: `r₂ = a₁ &minus; r₁`, `r₃ = a₂ &minus; a₁ + r₁`, and so on. Substituting `rₙ` into the final equation yields:

> `r₁ = aₙ &minus; aₙ₋₁ + aₙ₋₂ &minus; … + (&minus;1)ⁿ⁻¹ a₁ + (&minus;1)ⁿ r₁`

When `n` is **odd**, `(&minus;1)ⁿ = &minus;1`, so the two `r₁` terms add up (the system matrix has determinant 2) and give one unique solution:

> `r₁ = (a₁ &minus; a₂ + a₃ &minus; … + aₙ) / 2`

When `n` is **even**, `(&minus;1)ⁿ = +1`, so `r₁` cancels completely (determinant 0). The chain closes if and only if the alternating sum of side lengths is zero:

> `a₁ &minus; a₂ + a₃ &minus; … &minus; aₙ = 0`

Whenever that condition fails, the last circle misses the first by that exact alternating sum, no matter how you move the `r₁` slider. Whenever it holds, shifting `(r₁, r₂, r₃, …)` to `(r₁ + s, r₂ &minus; s, r₃ + s, …)` gives another solution for every real number `s`.

## Negative radii and internal tangency

Even when the equations have a solution, some `rᵢ` can turn out negative (for example, when one side of an odd polygon is much longer than the others, or when you push the even-`n` slider past a side length). Replacing a negative `rᵢ` with its absolute value `|rᵢ|` still produces a circle that touches both neighbors, because `|rⱼ| &minus; |rᵢ| = rⱼ + rᵢ = a` — the smaller circle simply sits inside the larger one and touches it **internally**. Dashed red circles mark these negative-radius cases.

## Edge midpoints and Pitot quadrilaterals

Exactly the same cyclic equations govern reconstructing a polygon from the midpoints of its sides (`vᵢ + vᵢ₊₁ = 2Mᵢ`): an odd polygon is uniquely determined by its edge midpoints, whereas an even polygon exists only if the alternating sum of its midpoints is zero, in which case there are infinitely many.

For `n = 4`, the closing condition `a₁ + a₃ = a₂ + a₄` is [Pitot's theorem](wiki:Pitot_theorem) for a [tangential quadrilateral](wiki:Tangential_quadrilateral): opposite sides have equal sums. Whenever a convex 4-gon satisfies this condition, all four points where consecutive circles touch lie on one circle centered at the quadrilateral's incenter — not just for one choice of `r₁`, but for every value on the slider, even when radii turn negative.

:::tip
Set `N = 4` and drag one corner until the alternating side sum reaches 0 and the dashed closing edge turns green. Then drag the `r₁` slider back and forth to watch the entire one-parameter family of touching circles breathe in and out.
:::
