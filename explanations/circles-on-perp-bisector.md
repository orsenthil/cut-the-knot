---
game: "This is a picture to explore: two circles touch both sides of a triangle while a third circle passes through B and C. There is nothing to win or lose."
howToPlay: Drag the blue points A, B, C or O, or focus one and use the arrow keys. Tick the boxes to show names, the two common tangents and the line joining S and T.
---

A circle through two points has its centre on the [perpendicular bisector](wiki:Perpendicular_bisector) of the segment between them. The surprise here is how two smaller circles, both touching the same two sides of the triangle, know exactly where that centre must be.

## One circle through B and C

O can slide anywhere on the perpendicular bisector of BC, and the [circle](wiki:Circle) (O) has radius `R = OB = OC`. Each side of the angle at A meets (O) in a second point besides B or C; the chord joining those two points is always *antiparallel* to BC — it is BC reflected in the angle bisector at A. The logic test checked this for hundreds of positions of the four draggable points.

## Two circles inside the angle

A circle touching both rays AB and AC has its centre on the [angle bisector](wiki:Angle_bisector) at A, and its radius is its distance to either ray. (I) is chosen tangent internally to (O); (P) is chosen tangent externally to it when O is on the far side of BC. The applet solves one quadratic for each centre and keeps the root nearer A, exactly as this port does; S and T are where the lines from O to the two centres meet (O). The line ST is the line of tangencies, and the test confirms it is *not* either of the two common [tangents](wiki:Tangent), just as the page says.

## Unger's condition

The page states a theorem of J. Marshall Unger: with (I) the [incircle](wiki:Incircle) of ABC and (P) any circle touching AB and AC, a circle through B and C tangent to (I) internally and (P) externally exists *if and only if* one of the common internal tangents of (I) and (P) is parallel to BC. The other internal tangent is then antiparallel to BC. Our test sets (I) to the incircle and slides (P) through 53 nearby positions: the parallel tangent and the existing circle occur together at the same position and nowhere else. With an arbitrary O, as in the applet, (I) need not be the incircle; the page only claims a tangent is parallel "at least when (I) is close to the incircle". The opening picture is such an approximation: its tangent lies about 4° from BC, not exactly on it. This is a faithful illustration, not a counterexample to the theorem.

:::tip
Tick Common tangents and slide O slowly: watch one dashed tangent swing towards BC while the small inner circle grows towards the incircle.
:::
