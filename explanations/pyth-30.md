---
game: Move the three corners of a right-angled triangle and watch four equal right-angled triangles build a square; there is nothing to win or lose.
howToPlay: Drag A, B or C, or focus one and press the arrow keys (Shift for bigger steps). Press Reset to put the triangle back where it started.
---

Start with a [right triangle](wiki:Right_triangle) and build four congruent right isosceles triangles on a chain of equal, alternately perpendicular sides. Something surprising happens at their tips: they land on the corners of a square. The live [cut-the-knot page](https://www.cut-the-knot.org/pythagoras/Pyth30.shtml) still embeds this applet and its one paragraph of instructions, so the construction below was checked against the applet itself; the fuller explanation is Proof #30 on its [proof index](https://www.cut-the-knot.org/pythagoras/index.shtml#30).

## The four triangles

Let the two shorter sides of the starting triangle be `a = |AB|` and `b = |BC|`, with `c = |AC|` the slanted side. The red triangle's hypotenuse is `BC`, and the other three are copies turned a quarter turn at a time. Each has hypotenuse `b`, two legs `b/√2`, and [area](wiki:Area)

> `b/√2 × b/√2 ÷ 2 = b²/4`.

The logic test measured all four triangles on 4,625 right triangles (a lattice sweep plus 4,000 seeded random positions): every hypotenuse had length `b`, every apex a right angle, and every area `b²/4`. The page's word "congruent" is correct — the four triangles really are the same size, not merely the same shape.

## A square at the tips

The four apices form a [square](wiki:Square_(geometry)). Its side is exactly `c`, the slanted side of the starting triangle, and consecutive hypotenuses are perpendicular. That square therefore has area `c²`. Each apex points away from the square's centre, across the hypotenuse of its own triangle — which is why the picture opens out instead of folding over itself. The test checked all four sides and all four right angles on every sampled triangle, with errors under `max(1e-7, 1e-9 c)` in board units.

## Where the formula comes from

The page says the hypotenuses cut the sides of the apex square at their midpoints, making pairs of equal triangles (one pair is filled green in the applet). Take the square's area in two ways: the four congruent triangles supply `4 × b²/4 = b²`, and the remaining part has area `a²`. So

> `a² + 4(b²/4) = c²`, &nbsp; that is, &nbsp; `a² + b² = c²`,

which is the [Pythagorean theorem](wiki:Pythagorean_theorem) with no words and no similar-triangle ratios. The logic test verified the identity over the whole sample, and also verified that the two green triangles in a pair always have equal area.

## One claim needs a condition

The midpoint claim is not true for every drag. The four hypotenuse *lines* always cross square sides at their midpoints, but when `a &gt; b` the red segment ends before that crossing: it stops `b/(2a)` of the way along the side, and the midpoint lies beyond its end. The page does not mention this, so the test asserts the corrected statement: midpoint cuts for the segments when `b ≥ a`, and the `b/(2a)` cutoff otherwise. Two small faithful details: A and B keep the same height while C and B keep the same column, so the right angle is never lost; and the applet rounds its filled polygons to whole pixels, while the SVG here keeps the exact positions. The applet has no buttons or messages, so Reset is an addition for this page.

:::tip
Drag B so that the short side becomes longer than the side the red triangle sits on, then watch the red dashes stop short of the square's midpoint.
:::
