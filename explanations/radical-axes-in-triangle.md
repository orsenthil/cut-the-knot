---
game: Move the points of a triangle and watch two circles meet again at Q, while the line through P and Q keeps aiming at the same spot X; nobody wins or loses.
howToPlay: Drag A, B, C or P, or focus a point and use the arrow keys (Shift for bigger steps). Press Hint to show the helper lines, Names for the labels, and Reset to start again.
---

Slide P along the side AB. Two circles change shape and their second crossing Q travels around the triangle, yet the line PQ always goes through the same point X. It is a picture to explore, not a game with a winner.

## The two tangent circles

The circle through A and P is drawn so that AC just touches it at A; the circle through B and P touches BC at B. Their common chord PQ is their [radical axis](wiki:Radical_axis): every point of PQ has the same power in the two circles. The applet builds each centre as the crossing of the perpendicular bisector of AP with the perpendicular to AC at A, and likewise at B.

## Why Q sits on the circumcircle

Because AC is a tangent, the tangent-and-chord angle at A gives `&ang;AQP = &ang;CAP`, and at B it gives `&ang;BQP = &ang;CBP`. Adding them gives `&ang;AQB + &ang;ACB = 180&deg;`, so A, C, B and Q form a [cyclic quadrilateral](wiki:Cyclic_quadrilateral). Q therefore lies on the [circumcircle](wiki:Circumcircle) of ABC. The logic test checks all three angle claims and that circle in thousands of positions.

## Where the fixed point is

Let X be the other place where PQ meets that circumcircle. An [inscribed angle](wiki:Inscribed_angle) gives `&ang;AQX = &ang;BAC`, so the arcs AX and BC are equal, and the line through X and C is [parallel](wiki:Parallel_(geometry)) to AB. C and the triangle never move, so this second crossing X does not either. The test confirms that X is the same point for every P, that P, Q and X are collinear, and that the line through C parallel to AB meets the circumcircle again at exactly that X.

## What the checks found

The live cut-the-knot page still embeds the Java applet twice, once with point names hidden and once with them shown; this port starts with names and hints shown, and its Hint and Names buttons replace the two checkboxes. The page's claim holds wherever the construction is genuinely drawn. The applet has two one-pixel habits that this port keeps: if P and Q come within one pixel (very close to A or B) it draws the perpendicular to PA instead of PQ, so X jumps and the picture no longer shows the fixed point; if X comes within one pixel of C it draws the tangent at C instead. P dragged off the side AB hides the circles. Here handles also stop at the board edge, and Reset returns to the opening positions; neither changes the geometry.

:::tip
Try sliding P all the way towards A: watch Q close in on P, then press Hint to see the circle through A, B and Q that keeps X in place.
:::
