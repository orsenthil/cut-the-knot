---
game: "This is a picture to explore: a point on an oval is built from two round circles, one wide and one thin."
howToPlay: Drag P around the oval, or drag a corner to change the oval. Turn on the extra lines and the names, then press Check the claims.
---

An [ellipse](wiki:Ellipse) with centre O and half-axes `a` (left–right) and `b` (up–down) sits between two [circles](wiki:Circle) about O, one of radius `a` and one of radius `b`. Every point P of the ellipse is assembled from one point on each circle — here is how, and what their midpoint is hiding.

## One point, read off two circles

Write a point of the ellipse as `P(t) = (a cos t, b sin t)`, measuring from O. The point `A(t) = (a cos t, a sin t)` lies on the circle of radius `a`, straight above or below P, and `B(t) = (b cos t, b sin t)` lies on the circle of radius `b`, level with P. So P simply borrows its sideways coordinate from A and its up-and-down coordinate from B: `P = (A.x, B.y)`. Each circle touches the ellipse at the ends of its own axis — the radius-`a` circle at the left and right ends, the radius-`b` circle at the top and bottom.

## The midpoint that is also a centre

A to P is vertical and B to P is horizontal, so triangle ABP is right-angled at P. Let M be the [midpoint](wiki:Midpoint) of the hypotenuse AB. Then M is also the [circumcentre](wiki:Circumcenter) of the triangle: `MA = MB = MP`, and triangles AMP and BMP are isosceles. Averaging A and B gives `OM = (a + b) / 2`, while the step from M to P is `MP = |a − b| / 2` — half the difference of the two radii, however round the parameter `t` is.

## The same point as a pair of turning arrows

Read points as [complex numbers](wiki:Complex_number) from O. Then `zA = a·e^{it}` and `zB = b·e^{it}` point the same way, so their midpoint is `zM = ((a + b) / 2)·e^{it}`. The step from M to P adds a second, counter-turning arrow: <blockquote>`zP = ((a + b) / 2)·e^{it} + ((a − b) / 2)·e^{−it}`</blockquote> which [Euler's formula](wiki:Euler%27s_formula) expands back to `a cos t + ib sin t`, as it should. The direction of the second arrow is `−t` — exactly the opposite of the direction of OM — but only while `a &gt; b`. If `b` is the larger half-axis, that arrow points the opposite way instead; and when `a = b`, M and P coincide and there is no arrow at all.

## A quarter turn gives the partner diameter

Turn A and B by a quarter turn about O to get A′ and B′. Mixing their coordinates the same way, `Q = (A′.x, B′.y) = (−a sin t, b cos t)` — the ellipse point whose parameter is `t + π/2`. The diameters PP′ and QQ′ are [conjugate diameters](wiki:Conjugate_diameters): the midpoints of all the [chords](wiki:Chord_(geometry)) parallel to one of them lie on the other. The radii OA and OA′ are perpendicular, by construction. PP′ and QQ′ themselves usually are not: their dot product is `(b² − a²)·sin t·cos t`, which vanishes when the diameters lie along the axes — and also, at every value of `t`, when `a = b`. For a circle every pair of diameters is perpendicular, axes or not.

:::tip
Stretch the ellipse tall instead of wide, so `b &gt; a`: watch M stay halfway between the circles while the step to P flips direction. Then drag the corners to make a circle (`a = b`) and check that PP′ and QQ′ stay perpendicular wherever P goes.
:::
