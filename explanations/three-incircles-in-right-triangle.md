---
game: Slide the top corner of a right triangle along the arc and watch how the three circle radii stack up to the height. There is nothing to win or lose.
howToPlay: Drag the blue dot, or focus it and use the arrow keys. Tick names to label the points, or press Reset to start again.
---

This theorem comes from an undated [Sangaku](wiki:Sangaku) wooden tablet from Japan's Iwate prefecture (problem 2.3.2 in Fukagawa and Pedoe's *Japanese Temple Geometry Problems*). Take any right triangle `ABC` with its right angle at `C`, drop the altitude `CD` to the hypotenuse `AB`, and draw the three [incircles](wiki:Incircle_and_excircles) of `ABC`, `ADC`, and `BDC`. No matter how you slide `C` along the [Thales semicircle](wiki:Thales%27s_theorem), the three inradii always add up to the altitude:

> `r₁ + r₂ + r₃ = CD`

## Three similar right triangles

Let the sides of `ABC` be `a = BC`, `b = AC`, and `c = AB`. Dropping the altitude `CD` splits `ABC` into two smaller right triangles, `ADC` and `BDC`, that share acute angles with `ABC` and are therefore [similar](wiki:Similarity_(geometry)) to it. Their hypotenuses are `b` and `a`, so their scale factors relative to `ABC` are `b/c` and `a/c`. Scaling `(b, a, c)` gives sides `b²/c, ab/c, b` for `ADC` and `ab/c, a²/c, a` for `BDC`. (The original cut-the-knot page has a small typo here, printing `b²/2` instead of `b²/c` for side `AD` and in the first line of `r₂`; the logic test confirmed that `AD = b²/c` everywhere and that `b²/2` disagrees whenever `c ≠ 2`.)

## The inradius of a right triangle

In any right triangle with legs `a, b` and hypotenuse `c`, the two tangents from the right-angle corner to the incircle form a square of side `r`, while the remaining pairs of tangents to the hypotenuse match the other corners. That leaves `(a − r) + (b − r) = c`, so:

> `r₁ = (a + b − c) / 2`

Because `ADC` and `BDC` are scaled copies of `ABC` by `b/c` and `a/c`, their inradii scale the same way: `r₂ = (b/c)·r₁` and `r₃ = (a/c)·r₁`. The logic test checked these formulas against both the applet's method (averaging the incenter's three perpendicular distances to the sides) and an independent angle-bisector construction across 1,200 positions along the semicircle, and they agree to rounding error.

## Adding the three radii

Factor out `r₁` and simplify using the [Pythagorean theorem](wiki:Pythagorean_theorem) (`a² + b² = c²`):

> `r₁ + r₂ + r₃ = (1 + b/c + a/c) · (a + b − c) / 2 = ((a + b)² − c²) / (2c) = ((a² + b² − c²) + 2ab) / (2c) = ab / c`

Twice the area of `ABC` is both `ab` (from the legs) and `c · CD` (from the hypotenuse and altitude), so `ab / c = CD`. The two bars on the right of the figure show this equality directly: the green altitude bar and the stacked blue, amber, and red radii bar always finish at the exact same height.

## A converse of Pythagoras

Notice that the algebra above never hides where `a² + b² = c²` enters: for any positive lengths, `(a + b − c)(a + b + c) / (2c) − ab / c = (a² + b² − c²) / (2c)`. So the sum of the three scaled inradii equals `ab / c` if and only if `a² + b² = c²`, making the Sangaku identity a quiet companion to the Pythagorean theorem.

:::tip
Slide `C` to the very top of the arc so the two smaller circles match, then slide it close to `A` or `B` and watch one small circle nearly vanish while the stacked bar still meets the altitude line.
:::
