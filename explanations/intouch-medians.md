---
game: Move the corners of a triangle and watch three lines that always meet at one point.
howToPlay: Drag A, B or C with a finger or mouse, or focus a corner and press the arrow keys. Tick names or hint to see the extra points and lines.
---

The circle tucked inside a triangle touches each side once. Join those three touch points and you get a smaller triangle. From the middle of each of its sides, a line is drawn straight across to the opposite side of the big triangle. The surprising part is that the three lines always pass through the same point, wherever you drag the corners. The original page attributes the statement to Savchev and Andreescu's *Mathematical Miniatures* (the printed page reference reads &ldquo;141&ndash;141&rdquo;).

## Where the small triangle comes from

The three touch points of the [incircle](wiki:Incircle) are A', B' and C'. Lines from one corner touching the same circle have equal lengths, so `AB' = AC'`, `BC' = BA'` and `CA' = CB'` ([tangents from one point](wiki:Tangent_lines_to_circles)). The midpoints of the sides of A'B'C' are named Am, Bm and Cm; the hint shows the three medians of that small triangle, each cut into two equal pieces marked with the same number of ticks.

## A stretch of minus two

A [centroid](wiki:Centroid) divides every median in the ratio 1:2. Let G' be the centroid of A'B'C'. Then a [homothety](wiki:Homothetic_transformation) with center G' and coefficient &minus;2 carries Am to A', Bm to B' and Cm to C'. In coordinates, `A' = 3G' &minus; 2Am`, and the same two formulas hold for B and C. Tick names and hint on the page to see the six equal halves that make this visible.

## Three lines through the incenter

A homothety sends every line to a parallel line. So the line through Am perpendicular to BC becomes the line through A' parallel to it, hence also perpendicular to BC. But A' is the foot of the perpendicular from the [incenter](wiki:Incenter) I to BC, so that image line is exactly IA'. The other two image lines are IB' and IC'. All three meet at I, and because the stretch can be undone, the original lines must meet at one point S too &mdash; the inverse image of I, namely `S = (3G' &minus; I) / 2`.

## Where S sits

That formula says S, G' and I lie on one straight line and `2 &times; SG' = G'I`, exactly as the page claims. The logic test checks this on every non-flat triangle in a 6&times;6 grid of possible corners plus 400 random triangles: the three perpendiculars agree on one point to better than a thousandth of a drawing unit, and the ratio holds to the same accuracy. Nothing about the triangle's shape is needed &mdash; only that it is a triangle.

:::tip
Try dragging C down until the triangle looks almost flat. Watch S move out along the line through G' and I: the equality still holds, but the drawing gets crowded.
:::
