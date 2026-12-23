---
game: "This is a picture, not a game: three triangles built on a triangle's sides make a new triangle with the very same centre."
howToPlay: Drag A, B or C, or focus a corner and use the arrow keys. Tick the boxes to show extra lines, circles and names; press Reset diagram to start over.
---

Three equilateral triangles sit on the sides of a triangle. Join their centres and something surprising happens: the new triangle has exactly the same centre as the old one, even while you drag its corners around. The old applet added several more facts about the same picture; this page draws all of them with SVG.

## The claim on the old page

The headline of [Napoleon's theorem](wiki:Napoleon%27s_theorem) says that the centres A′, B′, C′ of the three [equilateral triangles](wiki:Equilateral_triangle) on BC, CA and AB themselves form an equilateral triangle. The first property on the cut-the-knot page goes further: `the centroid of A′B′C′ is the same point as the centroid of ABC`. It holds for both the outer and the inner construction. The live page now shows only still pictures of the properties; it no longer embeds the Java applet. A [2005 archive of the page](https://web.archive.org/web/2005/http://www.cut-the-knot.org/Curriculum/Geometry/NapoleonProperties.shtml) has the working applet and says that dragging a vertex across the opposite side turns the outer construction into the inner one. This port follows the applet in `classes.zip`, which uses one fixed 60-degree turn, so that same flip changes outer into inner.

## Why the two centres agree

Let `R` be the turn that carries the far end of a side to its equilateral tip. Then `A″ = B + R(C − B)`, `B″ = C + R(A − C)` and `C″ = A + R(B − A)`. The three turn vectors cancel around the triangle, so `A″ + B″ + C″ = A + B + C`. Each centre of a Napoleon triangle is the average of its equilateral tip and the two old corners, for example `A′ = (A″ + B + C)/3`. Adding the three gives `A′ + B′ + C′ = A + B + C`, hence their [centroid](wiki:Centroid) is `(A + B + C)/3` — the centroid of ABC. The logic test measures a difference of under `0.000000000001` board units on the starting triangle and stays within a drawing tolerance over hundreds of configurations.

## Fermat's point and the circles

The lines from A, B and C to the far tips meet in one point, called a [Fermat point](wiki:Fermat_point). At that point the three lines make angles of 120 degrees. Each Napoleon centre is also the centre of the [circumcircle](wiki:Circumcircle) of its equilateral triangle, so a side such as B′C′ is the [perpendicular bisector](wiki:Perpendicular_bisector) of the segment from that meeting point to A. The page limits the circle meeting to acute triangles; in our sweep the three circles also pass through the same point for obtuse triangles, where that point need not be the distance-minimising Fermat point. One drawing quirk is kept: with Show medians on, the applet joins C′ to N<sub>b</sub>, the midpoint of C′A′, although the true median ends at N<sub>c</sub>, the midpoint of A′B′; the check uses N<sub>c</sub>.

## The other listed properties

The page also says that the midpoint of A to the outer tip on BC is the midpoint of the two inner tips on CA and AB, and likewise around the triangle; that the six points A′ K<sub>c</sub> B′ K<sub>a</sub> C′ K<sub>b</sub> form a regular hexagon; and that the midpoints of pairs of equilateral tips form a third equilateral triangle with A. All three survive the same sweep in both orientations. When a triangle is almost flat, the applet's own intersection test refuses to draw its Fermat point; this page does the same rather than showing a point far off the board.

:::tip
Turn on Show medians and drag one corner: the small G dot stays exactly where the three medians of the original triangle cross, and the same dot is the centre of the coloured Napoleon triangle.
:::
