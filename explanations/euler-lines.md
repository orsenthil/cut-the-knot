---
game: Three triangles share the point A, and each has a special straight line in it; can you turn two of those lines so they run alongside the sides? There is nothing to win or lose.
howToPlay: Tick Euler lines, then drag the dots or the grey lines (or Tab to a dot and use the arrow keys). Tick the other boxes to see how the lines are made.
---

Take a triangle `ABD` and a point `C` on its base line `BD`. The two smaller triangles `ABC` and `ACD` are joined along `AC`, like Siamese twins. Each has an [Euler line](wiki:Euler_line). The surprise: if the Euler line of `ACD` is parallel to `AB`, then the Euler line of `ABC` is parallel to `AD`, and the two lines meet on `BD`.

## One line through three centres

The [altitudes](wiki:Altitude_(triangle)) of a triangle meet at its orthocenter `H`, the perpendicular bisectors of its sides at its [circumcenter](wiki:Circumcircle) `O`, and its medians at its [centroid](wiki:Centroid) `G`. These three always lie on one line, with `HG = 2&middot;GO`. An equilateral triangle is the exception: the three points are one point, and there is no line.

## Two helper lines that meet on the base

Wherever `C` is, draw a line through the centroid of `ACD` parallel to `AB`, and one through the centroid of `ABC` parallel to `AD`. A centroid is the average of the three corners, `(A + C + D)/3`. Moving from it by `(B &minus; A)/3` goes parallel to `AB` and lands on `(B + C + D)/3`. Moving from `(A + B + C)/3` by `(D &minus; A)/3` lands on the same point:

> both lines cross `BD` at `(B + C + D)/3`.

The two lines drawn the same way through the circumcenters also meet on `BD`, though at a different point.

## Why the twins turn together

Suppose the Euler line of `ACD` is parallel to `AB`. It goes through the centroid and the circumcenter of `ACD`, so both helper lines of `ACD` are that one line, and it crosses `BD` at a single point `X`. Then the lines from `X` to the centroid and to the circumcenter of `ABC` are both parallel to `AD`, so they are one line too: the Euler line of `ABC`. And `X = (B + C + D)/3` is where the two Euler lines meet.

The page this picture comes from states the result with no conditions. One is needed: if `ABC` is equilateral, the Euler line of `ACD` is parallel to `AB`, but `ABC` has no Euler line at all.

## Where to put C

Measure along the base from the foot of the perpendicular from `A`. Let `B`, `C`, `D` be at `b`, `c`, `d` and let `A` be at height `h`. The lines are parallel exactly when

> `c = &minus;h&sup2;(b + d) / (h&sup2; + 3bd)`.

So there is just one such `C`, which the button *Make them parallel* finds; it may lie outside the segment `BD`. If the bottom of the fraction is zero there is usually none. But if `ABD` is equilateral, top and bottom are both zero, and every `C` works.

:::tip
Press *Make them parallel*, then tick *Centroids* and *Circumcenters* and drag `A`. Press the button again: the ringed meeting point is again `(B + C + D)/3`, the average of the three points on the base.
:::
