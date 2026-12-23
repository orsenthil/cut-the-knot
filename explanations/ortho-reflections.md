---
game: "This is a picture to explore: a triangle, a line through a special point, and the three mirror images of that line."
howToPlay: Drag A, B, C or M, or focus a dot and use the arrow keys. Tick the boxes to show the names or the lines from the corners.
---

Move the dots and the three mirror images of the line keep meeting in one place. That place always sits on the circle through the triangle's corners. This result is due to L. Carnot (1801).

## The point and its mirrors

The three lines from the corners that meet the opposite sides at right angles pass through one point `H`, the [orthocenter](wiki:Orthocenter). Reflect `H` in a side and the new point `K` falls on the [circumcircle](wiki:Circumcircle). So does each of `Kₐ`, `K_b` and `K_c`. The logic test checked this on more than four thousand triangles, with the largest error below `0.000001` of a side length.

## Why the mirrors meet there

Let the moving line meet `BC` at `Tₐ` and `AC` at `T_b`, and call the angles it makes there `α` and `β`. In the arrangement drawn on the old page, `α + β + ∠ACB = 180°`. The mirror in `BC` is the line `TₐKₐ`; the mirror in `AC` is `T_bK_b`. Their angle at `Q` is

> `∠TₐQT_b = 180° − (180° − 2α) − (180° − 2β)`
> `= 2(α + β) − 180° = 2(90° − ∠ACB)`.

That is half the arc `KₐCK_b`, so `Q` is an [inscribed angle](wiki:Inscribed_angle) on the same circle. The other two pairs of mirrors meet at the same `Q`, since each mirror is used twice and meets the circle only at its `K` and at `Q`. The test confirmed the three crossings agree and lie on the circle on more than four thousand configurations, including obtuse triangles. The old page warns that other arrangements need other angle cases: outside its figure the smaller angle at `Q` can be the supplementary one. The circle and meeting claims still hold.

## The small drawing quirk

The applet finds `K` by rotating the point around a side end by twice an angle, which is the same as dropping a perpendicular and doubling it; the test checks both ways agree. If the moving line runs parallel to a side there is no crossing `T`, so the applet puts a stand-in point one hundred side-lengths away. The drawing is then only an approximation: the test allows a gap of up to `0.03` of a side length there. In a right triangle `H` is a corner and two sides run through it, so the applet has no angle to rotate by and draws no `Q`; this port keeps that quirk.

:::tip
Try dragging `M` until the moving line is parallel to a side, then tick "Show altitudes" and watch where `H` goes.
:::
