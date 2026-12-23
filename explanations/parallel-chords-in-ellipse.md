---
game: Two parallel lines cut the oval in two pairs of points; the midpoints of each pair always lie on a straight line through the centre, and there is nothing to win or lose.
howToPlay: Drag the blue lines by an end or their middle, or focus a dot and use the arrow keys (Shift for bigger steps). Drag the grey corners to change the oval, use the names button to show or hide labels, and press Reset to start over.
---

Suppose you are handed an [ellipse](wiki:Ellipse) but nobody marks its centre. Draw two parallel lines across it, mark the middle of each chord, and join those two middles. That line goes through the centre. Do it again in another direction and the two lines meet exactly at the centre. The [cut-the-knot page](https://www.cut-the-knot.org/Curriculum/Geometry/ParallelChordsInEllipse.shtml) still embeds the Java applet this port follows.

## The construction, step by step

Each blue line meets the oval at two points, labelled `A`, `B` on one line and `C`, `D` on the other. Their middles are `M` and `N`. The applet draws the red line `MN` whenever `M` and `N` are more than 2 pixels apart. The logic test swept 36 directions and many offsets, then checked thousands of random pictures: the distance from the centre to `MN` stayed below `1e-8` board units, and pairs of midlines from different directions met at the centre to within `1e-7`.

## Why a circle makes it obvious

In a circle, the middle of every chord lies on the diameter perpendicular to that chord, so two parallel chords have their middles on the same diameter and that diameter passes through the centre. An ellipse is a circle stretched along one axis: `(u,v) → (a·u, b·v)`. Such an [affine transformation](wiki:Affine_transformation) sends straight lines to straight lines, keeps incidences, and multiplies every segment on one line by the same factor. It therefore keeps midpoints: the stretched chords' middles are the stretched circle middles, and the red line is the stretched diameter.

## Other conics, and two honest exceptions

A [hyperbola](wiki:Hyperbola) is also centred, so the same rule works: the test cut `x²/4 − y²/9 = 1` with many equal-slope lines and found every midline through the origin. For a [parabola](wiki:Parabola) the centre is a point at infinity, so the midlines become lines parallel to the axis; the test confirmed that equal-slope chords of `y = x²/4` have midpoints with the same `x`. The page's mention of [tangent](wiki:Tangent)-based constructions is a different method and needs no red midline here.

Two quirks are kept from the Java code. A corner drag is ignored if the mouse is within 10 pixels of the centre, and the centre itself never moves when a corner is dragged. When the two midpoints come within 2 pixels the applet leaves the previous red line on screen instead of erasing it. A horizontal line makes the applet divide by zero, so this port simply hides that chord; the test counts those pictures separately.

:::tip
Try dragging one blue line by its middle until it is nearly parallel to the top edge, then turn the names on and watch M and N slide along the same red line.
:::
