---
game: Move the three points where the circle touches the triangle and watch three other points line up; there is nothing to win or lose.
howToPlay: Drag A&prime;, B&prime; or C&prime; around the circle, or focus one and use the arrow keys. Drag O to move the picture, R to change its size, and tick the boxes to show names, the line or G.
---

The claim is a small surprise: touch a circle at three places, join the touching points into one triangle, draw the tangents to make a second triangle, and three crossings of matching sides always fall on one straight line. This is the page's theorem about Nobbs' points and the Gergonne line. The live cut-the-knot page now has only the text; the Java applet it describes is preserved in the [14 July 2007 Wayback capture](https://web.archive.org/web/20070714044045/http://www.cut-the-knot.org/Curriculum/Geometry/Nobbs.shtml), where `code="Nobbs"` appears in both applets on the page. This port follows that applet's construction and its three checkboxes, with a Reset button added for convenience.

## Two triangles and one circle

The circle is the [incircle](wiki:Incircle) of the outer triangle: each side just touches it at A&prime;, B&prime; or C&prime;. Those three touching points form the contact triangle. Join each corner of the outer triangle to the touching point on the opposite side and the three lines meet at one point, the [Gergonne point](wiki:Gergonne_point) G. The applet draws these three blue cevians only when you tick *Gergonne point*.

## Why the three crossings line up

Name the crossings of matching sides A&Prime; = BC &cap; B&prime;C&prime;, B&Prime; = CA &cap; C&prime;A&prime; and C&Prime; = AB &cap; A&prime;B&prime;. They are the *Nobbs points*. The page's exact claim is that A&Prime;, B&Prime; and C&Prime; are [collinear](wiki:Collinearity). One reason is [Desargues' theorem](wiki:Desargues%27_theorem): the two triangles are perspective from G, so their corresponding side lines cross on a single axis.

The logic test checks the claim on 7,917 non-degenerate configurations (every ordered triple of contact angles on a 10-degree grid, plus random positions). The largest distance of the third crossing from the line through the other two was `1.12e-10` board units, and the three cevians missed a common point by at most `6.39e-12`. The page's claim holds.

## The line is a polar

There is a second, stronger description on the page. For a circle of radius `r` and centre O, the [polar](wiki:Polarity_(mathematics)) of a point G is the line of points P with `(P &minus; O) &middot; (G &minus; O) = r&sup2;`. Since A&prime;B&prime; is the polar of C and AB is the polar of C&prime;, their crossing C&Prime; is the pole of CC&prime;. By La Hire's theorem the three poles of the concurrent cevians lie on the polar of G — which is exactly the Gergonne line. The test measured this relation on the same 7,917 configurations: the worst relative error was `2.63e-12`.

## The equilateral exception

If the touching points are spaced evenly around the circle, both triangles are [equilateral](wiki:Equilateral_triangle). Then each contact side is parallel to its matching tangent side, so a crossing runs off to infinity and the Gergonne line becomes the line at infinity. The old applet uses the same pixel-sized parallel test as this port: a crossing whose determinant is below 1 becomes NaN and is simply not drawn. Drag B&prime; close to 120 degrees from A&prime; to watch the green dots shoot far out of view before they disappear.

:::tip
Try ticking names and the Gergonne line together, then drag O: the whole picture moves and the three green dots still lie on the magenta line.
:::
