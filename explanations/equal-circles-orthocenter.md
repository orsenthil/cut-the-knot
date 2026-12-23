---
game: "This is a picture, not a game: the three circles through two corners and the point where a triangle's heights meet are the same size as the circle around the whole triangle."
howToPlay: Drag A, B or C with a mouse or finger, or focus a dot and use the arrow keys. Tick the boxes to show names, heights, the equal diameters or the outside triangle.
---

Start with any triangle. Each pair of corners and the point where the three heights meet determines a circle. The surprise is that all three of those circles are the same size as the [circumcircle](wiki:Circumcircle) of the triangle you started with. Drag a corner and see if you can break that.

## The point where the heights meet

The three lines from a corner straight across the opposite side meet at the [orthocenter](wiki:Orthocenter) `H`. For `ABC`, the circle through `B`, `C` and `H` has the same radius as the circle through `A`, `B` and `C`. The same goes for the circles through `C,A,H` and `A,B,H`. "Equal" here means equal in size, not the very same circle: the three new circles pass through different points.

## Reflecting the point across a side

Here is the page's first proof. Let the [altitude](wiki:Altitude_(triangle)) from `A` meet `BC` at `Ha`, and let it cross the circumcircle again at `P`. Reflecting `H` in `BC` lands exactly on `P`, so `Ha` is the midpoint of `H P`. Triangles `HBC` and `PBC` then have the same base and the same height, hence they are congruent and their circumcircles are equal. But `P` is already on the circumcircle of `ABC`, so that circle *is* the circle through `B`, `C` and `H`.

## Three equal diameters

Write the corners as vectors from the circumcenter `O`. Then `H = A + B + C &minus; 2O`. The point opposite `H` on the circle through `B,C,H` is `A&prime; = B + C &minus; A`, and cyclically `B&prime; = C + A &minus; B` and `C&prime; = A + B &minus; C`. So `A`, `B` and `C` are the midpoints of `B&prime;C&prime;`, `C&prime;A&prime;` and `A&prime;B&prime;`: `A&prime;B&prime;C&prime;` is the [anticomplementary triangle](wiki:Medial_triangle) of `ABC`, with four times its area and `H` as its circumcenter. The three diameters `HA&prime;`, `HB&prime;` and `HC&prime;` all equal `2R`, the circumdiameter. Tick "Show hint" and "Show premise" to see the right angles which say that those segments really are diameters.

## What was checked

The logic test checks all of the page's claims on the opening shape, ten hand-picked triangles, a grid of 400 shapes and 700 random ones: equal radii, equal diameters, `H` as the outer triangle's circumcenter, the three straight lines `A&prime;BC&prime;` and so on, the four congruent triangles, the area ratio four, and the reflected point on the circumcircle. Every number is compared with a second transcription of the applet's own bytecode and with the closed formulas above; all of them agree. A triangle that is flat, or right-angled so one of the three circles degenerates, is refused, as the applet's own guard did. The live [cut-the-knot page](https://www.cut-the-knot.org/Curriculum/Geometry/EqualCirclesOrthocenter.shtml) now has a GeoGebra figure instead of the Java applet; a [2010 capture](https://web.archive.org/web/20100120073241/http://www.cut-the-knot.org/Curriculum/Geometry/EqualCirclesOrthocenter.shtml) shows the original `EqualCirclesOrthocenter` applet on that address. That old page also passed a `ShowNames` parameter the applet never read, so all four boxes start unchecked here, and the "New diagram" button is an addition for exploration.

:::tip
Tick "Show premise" and then "Show hint": the six little square corners at A, B and C show why the lines from H are diameters of equal circles.
:::
