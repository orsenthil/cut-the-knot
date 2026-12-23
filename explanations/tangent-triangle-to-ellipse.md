---
game: Two dots on an ellipse and a few straight lines can track down its centre; there is nothing to win or lose.
howToPlay: Drag A or B along the curve, or drag a corner of the dashed box to reshape the ellipse. Tick Show names to label the points, or press Reset to start again.
---

Choose two points on an [ellipse](wiki:Ellipse) and draw the lines that just touch it there. Those two [tangents](wiki:Tangent) meet at `S`. Join the chosen points to make a chord, find its midpoint `M`, and draw the line `SM`. It goes right through the centre. Do it with a second pair of points and the two lines cross at the centre: that is the whole ruler-and-compass construction.

## Where the touching lines come from

For the ellipse `(x−h)²/a² + (y−k)²/b² = 1`, the tangent at `P` is perpendicular to `((P.x−h)/a², (P.y−k)/b²)`. The applet instead scales `P` onto a circle of radius 1000, takes the tangent there and scales back; both give the same line. The logic test writes out that second method straight from the bytecode and compares its `S` and `M` with the core for more than 1500 sizes and pairs of points, plus 900 random ones: they agree to rounding.

## Why the middle line finds the centre

On a circle, the tangents at `A` and `B` meet on the perpendicular bisector of the chord `AB`, which runs through the centre. An ellipse is an [affine](wiki:Affine_transformation) image of a circle: stretch it sideways or upwards and straight lines, crossings and midpoints still line up the same way, so `S`, `M` and `O` remain on one line. The test checks this on a stretched and tilted copy of a circle, and checks the original pair of points on every grid case. When `A` and `B` are opposite ends of a diameter the tangents are parallel and `S` is at infinity, so the figure reports that no line can be drawn.

## One correction to the page's explanation

The old page says that *projective* transformations preserve relative lengths on a line and therefore midpoints. That is true of affine transformations, but not of projective ones in general: a projectivity can move the midpoint of two points. The construction is still valid for every [conic](wiki:Conic_section), for a different reason. The test verifies the two-line construction on a hyperbola, and on a parabola it finds `SM` parallel to the axis, which is what having its centre at infinity means. The page's other construction also holds: the midpoints of any two parallel chords lie on one line through the centre.

:::tip
Drag `A` towards `B`: `S` runs off the picture and the green line becomes almost parallel to the second one you would draw. Drag a dashed corner to squash the ellipse into a near-circle and watch the tangents turn symmetrically.
:::
