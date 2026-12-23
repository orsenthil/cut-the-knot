---
game: Drag the three circle centers `O`, `P`, and `Q` and watch the green segment `DE` stay a diameter of the third circle. There is nothing to win or lose.
howToPlay: Drag a center, or focus it and use the arrow keys. Switch between externally and internally tangent circles, or tick the boxes to show the labels, the full diameter line, or the angle hint.
---

Whenever three circles `S1`, `S2`, and `S3` touch pairwise at three distinct points `A`, `B`, and `C`, the two lines from one tangency point `C` through the other two tangency points `A` and `B` always cut `S3` again at two antipodal points `D` and `E` &mdash; the ends of a [diameter](wiki:Diameter) of `S3`.

## Two pairs of isosceles triangles

Let `O`, `P`, and `Q` be the centers of `S1`, `S2`, and `S3`. Because two tangent circles share a common tangent line at their touchpoint, the centers and the touchpoint are always [collinear](wiki:Collinearity): `O, C, P` lie on one line, `O, B, Q` on another, and `P, A, Q` on a third.

Now look at triangles `OBC` and `QBE`. Both are isosceles (`OB = OC = r1` and `QB = QE = r3`). Because `O, B, Q` lie on one line and `C, B, E` lie on another, the base angles at `B` are equal (vertical angles when the circles touch externally, or the very same angle when they touch internally). Therefore the other base angles match too:

> `&ang;OCB = &ang;OBC = &ang;QBE = &ang;QEB`

Equal alternate interior (or corresponding) angles along transversal `CBE` mean the radii `CO` and `EQ` are parallel: `CO &parallel; EQ`. By the exact same argument on isosceles triangles `PAC` and `QAD`, `&ang;PCA = &ang;QDA`, so `CP &parallel; DQ`.

## Why D, Q, and E line up

Because `O`, `C`, and `P` are collinear, `CO` and `CP` are parts of the single line `OP`. Both `EQ` and `DQ` pass through the same point `Q` and are parallel to that same line `OP`. By Euclid's parallel postulate, there is only one line through `Q` parallel to `OP`, so `D`, `Q`, and `E` must all lie on it. That makes `DE` a diameter of `S3`, and it is always parallel to `OP`.

## External and internal tangency

The same proof works without changing a single step when `S1` and `S2` sit inside `S3` and touch it internally &mdash; a configuration closely related to Lemma 1 of [Archimedes' Book of Lemmas](wiki:Book_of_Lemmas). You can also see both cases at once through [homothety](wiki:Homothety): the central dilation at `B` taking `S1` to `S3` sends radius `OC` to parallel radius `QE`, and the dilation at `A` taking `S2` to `S3` sends `PC` to `QD`.

:::tip
Tick **hint** to see the dashed red segment `OP` and the matching double and triple angle arcs (`&ang;OCB = &ang;QEB` and `&ang;PCA = &ang;QDA`). Then switch between **externally** and **internally** while dragging `Q` to watch `DE` stay parallel to `OP`.
:::
