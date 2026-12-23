---
game: Two butterflies live on two circles, and the dots where their sides cross the black line can be made to land exactly on top of each other.
howToPlay: Drag blue and red points around their circles, or slide a centre or rim point sideways on the middle row. Focus a point and use the arrow keys (Shift for bigger steps).
---

This is the third of Bogomolny's Two Butterflies generalizations of the [Butterfly theorem](wiki:Butterfly_theorem): the two butterflies need not live on the same circle, the circles need not even meet, and still three matching dots force the fourth to match.

## Two butterflies and the black line

Four blue points on the blue circle are joined in the order 1–2, 2–4, 4–3, 3–1, counting round the circle: a self-crossing quadrilateral, a "butterfly". The red points on the red circle make a second butterfly the same way. Each side, extended, meets the black line in a dot: four blue dots and four red dots. The claim, carried over from the first Two Butterflies theorem, is that if three blue dots coincide with the three matching red dots, the fourth pair coincides too — you never have to chase all four.

> `blue dot k = red dot k for three values of k &nbsp;⇒&nbsp; blue dot = red dot for the fourth`

## The black line is a radical axis

The black line is the [radical axis](wiki:Radical_axis) of the two circles: the set of points with equal [power](wiki:Power_of_a_point) with respect to both, `|X−C<sub>blue</sub>|² − R<sub>blue</sub>² = |X−C<sub>red</sub>|² − R<sub>red</sub>²`. It is always a straight line perpendicular to the line of centres. When the circles meet, it is the line through their two meeting points — the "AB" of the older theorem. When they do not meet, that role passes to this line, so the restriction that the circles intersect was never needed. Even when one circle sits inside the other, the power line still exists (unless the circles are concentric, when no line is drawn).

## Why three dots force the fourth

Use a coordinate `s` along the black line, and let `s₀, s₁, s₂, s₃` be the blue dots. The lemma behind the proof says that a circle through the four butterfly vertices can be written using the side lines, as `f = α·l₀l₂ + β·l₁l₃`, where the `l`'s are the (opposite) side lines. On the black line each side line contributes just its dot, so the blue circle restricts to `α(s−s₀)(s−s₂) + β(s−s₁)(s−s₃)`. The red circle restricts the same way with its own constants and dots. But on the radical axis the two circle equations agree — their difference is the equation of the axis itself — so the two expressions are the same polynomial. If the first three dots match, comparing the two sides forces the constants to match too (a dot cannot equal two different others in a non-degenerate picture), and then the last factor forces `s₃` to match as well. The argument is pure polynomial algebra on the line, which is why it does not care whether the circles actually meet the line in real points.

Building the red butterfly so its first three sides pass through the first three blue dots makes the point directly: the fourth pair then coincides as well, in intersecting, separate, nested, equal-radii and tangent pictures alike.

## Two drawing details

The centre and rim points of each circle slide only sideways along the middle row, so the two centres always share a row and the black line in this picture is always vertical; in general it is perpendicular to the centre line, whatever direction that has. Dragging a centre or rim point rebuilds that circle with its four points carried round at the same angles.

Near tangency the drawn line is only approximate: if an end of one horizontal diameter is within 0.1 of an end of the other, the vertical line through that x is drawn instead of the exact radical axis. At exact tangency that line is exactly right — the vertical common tangent is the radical axis — but merely near tangency it can sit a little off the true axis, and chained pictures there can miss by more than rounding error. The eyes open when the first three blue dots each lie within 1.3 units of a distinct red dot; the fourth pair is guaranteed by the theorem, in exact pictures, rather than checked.

:::tip
Try this: pick any red point. Drag the red point joined to it so the line between them passes through a blue dot, then the next red point so its line passes through the next blue dot, and once more. Now watch the fourth red dot: the theorem says it lands on the fourth blue dot by itself, wherever you started.
:::
