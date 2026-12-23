---
game: Two circles touch at T, one inside the other, and a line across the big circle just touches the small one at P. Does TP always split the angle at T exactly in half?
howToPlay: Drag T and the two dots on the circles, or focus a dot and use the arrow keys. Show the names or the proof labels, then press Check the bisector.
---

Two circles touch at a point T, with the smaller one inside the larger. A chord of the large circle just touches the small circle at P. The line TP then splits the angle at T exactly in half — however the chord is tilted. That is the surprise: P is defined using the small circle, yet the claim is only about the large circle and T.

## The setup

Because the circles touch at T, they share one [tangent](wiki:Tangent_(geometry)) line there: the dashed line through T. Call the ends of the chord A and B, and call the two halves of the angle at T `x = angle ATP` and `y = angle PTB`. The claim is that `x = y`, so TP is the [angle bisector](wiki:Angle_bisector) of angle ATB. This holds when the smaller circle sits inside the larger one, with both circles on the same side of the common tangent at T. It need not hold if you drag a circle point across T, putting the circles on opposite sides of the tangent: then TP generally does not halve the angle.

## Two tangents from one point

Suppose the chord is not parallel to the tangent at T, and meets it at Q. From Q there are two tangents to the small circle — one touching at P and one touching at T — and tangents from a single outside point to a circle have equal lengths, so `QP = QT`. Triangle PQT is therefore isosceles, and its base angles are equal: `angle PTQ = angle TPQ`. If the chord is parallel to the tangent at T, there is no Q, but then the whole picture is symmetric about the vertical line through T, and TP obviously bisects the angle.

## The angle chase

Write `z` for the angle from TB to the tangent at T, measured as a directed angle. The angle at P in triangle PQT splits as `angle TPQ = y + z`, because TPQ is built from the angle PTB together with the angle between TB and the tangent direction. Looking at the same angle from triangle ATB, `angle TPQ = x + z`: the exterior angle at P equals angle x plus the angle TAB, and TAB equals z because the angle between a tangent and a chord equals the angle in the opposite segment. Cancelling z gives `x = y`. Read with ordinary unsigned angles, the middle steps can come out supplementary instead of equal, depending on which side Q falls; measured modulo 180 degrees they are equalities as written, and the conclusion is the same.

## A shorter reason: stretching one circle onto the other

The two circles are related by a [homothety](wiki:Homothetic_transformation) — a stretch centred at T that sends the small circle onto the large one. It sends P to a point K on the large circle, lying on the ray TP. The tangent at K is parallel to the tangent at P, and the tangent at P is the chord AB itself. A tangent parallel to a chord touches at the midpoint of its arc, so K is the midpoint of arc AB. The line TK — which is the line TP — therefore bisects angle ATB. Variants of the problem replace the touching point or the tangent line, but the splitting itself is exactly this stretching argument.

:::tip
Tilt the chord until it is parallel to the dashed tangent: Q runs off to infinity, yet x and y stay equal all the way.
:::
