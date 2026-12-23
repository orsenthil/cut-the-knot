---
game: Move the corners of a triangle and watch a line that can be found again inside a smaller triangle.
howToPlay: Drag A, B or C with a mouse or finger, or focus a corner and use the arrow keys. Press Show names and Show Euler line to follow the line as it crosses the sides.
---

A triangle has several special centres. For most triangles they sit on one straight line, and that line can be used to build a new triangle. The surprising part is that the new triangle has its own line, and it points in a fixed direction.

## One line through three centres

The [centroid](wiki:Centroid) is the balance point, the [circumcenter](wiki:Circumcenter) is the centre of the circle through the corners, and the [orthocenter](wiki:Orthocenter) is where the three altitudes meet. These three points lie on the [Euler line](wiki:Euler_line). Press the three centre buttons to see them; the dashed line is drawn through the last two of them. In an [equilateral triangle](wiki:Equilateral_triangle) all three coincide, so there is no one line to draw.

## A second triangle from the first line

The first line crosses line AB at M and line AC at N. Those two points and A make a new triangle AMN. The page states exactly one claim:

> `Let the Euler line of ΔABC meet line AB in M and line AC in N. Then the Euler line of ΔAMN is parallel to BC.`

The logic test checks this on an integer grid and on thousands of random triangles, using both the applet's own arithmetic and an independent coordinate calculation. It holds every time both Euler lines exist and M and N are distinct. The live page now shows a GeoGebra drawing instead of the Java applet; an [archived 2007 snapshot](https://web.archive.org/web/20070713195416id_/http://www.cut-the-knot.org/Curriculum/Geometry/EulerToEuler.shtml) at the same address embeds `CODE="EulerToEuler"` and carries the same sentence.

## Why the new line keeps its direction

Put A at the origin and write the other corners as vectors `b` and `c`. The Euler line of ABC is parallel to `b + c − 3O`, where O is its circumcenter. If M = `m b` and N = `n c`, the circumcenter `O′` of AMN can be written `p b + q c`. Solving the two perpendicular-bisector equations for M and N gives `p + q = (m + n)/3`. The Euler line of AMN therefore points along `m b + n c − 3O′`, whose cross product with `c − b` is zero. So it is parallel to BC. This is the corollary the article draws from the [complete quadrilateral](wiki:Complete_quadrilateral) theorem: if one of four lines is parallel to the Euler line of the triangle made by the other three, the same is true for each of the four.

## What the applet leaves undrawn

The Java code needs the two centres of a triangle to be more than half a unit apart before it draws an Euler line, and it rejects a line intersection when the determinant is below one. Those are drawing limits, not exceptions to the claim: the test checks the claim only where a line can actually be drawn. With an isosceles triangle at A, M and N both fall on A, so there is no new triangle to measure. The original checkboxes are shown here as buttons so they can be used with a keyboard or a finger.

:::tip
Try making AB and AC almost equal, then drag A a little to one side: watch the second line swing until it is parallel to BC again.
:::
