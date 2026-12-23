---
game: "This is a drawing to explore, not a game to win: a point is built from the triangle, and two walks keep hopping onto its sides."
howToPlay: Drag A, B, C or P with a mouse or finger, or focus one and use the arrow keys. Click the board to start the walks, press Step or Animate, and tick the boxes to show the point, its circle and the reflected triangle.
---

The applet is named *Lemoine*, but no page for it could be found: the archive has only its classes and no page address, and searches of cut-the-knot.org and the Wayback Machine turned up no page that embeds it (the nearest live page is [All about Symmedians](https://www.cut-the-knot.org/triangle/symmedians.shtml)). So there are no page claims to check here. What the code actually does is checked instead, and it says something surprising: the point it constructs is the **orthocenter**, not the Lemoine point.

## The point the code really builds

The code takes the angle bisector from A to BC and the midpoint of BC, reflects A in the line through those two points, and meets the line from A to its reflection with BC. Both of those points lie on BC, so the bisector is only a long way of naming the side, and the result is the foot of the [altitude](wiki:Altitude_(triangle)) from A. It does the same at B and C and intersects two altitudes, which gives the [orthocenter](wiki:Orthocenter) H. The test checks on all 2,148 triangles of a grid that H lies on all three altitudes, and that `H = A + B + C - 2O` for the circumcenter O. It also checks a quirk: on an isosceles triangle the midpoint and the bisector foot coincide, the applet's line has no direction and its arithmetic gives a wild point, so the port falls back to the side itself.

## Why it is not the Lemoine point

The [Lemoine point](wiki:Symmedian) K (the symmedian point) is where the three symmedians meet; it has barycentrics `a² : b² : c²` and trilinears `a : b : c`, and it is the isogonal conjugate of the centroid. In a right triangle H is the right-angle corner, while K is the midpoint of the altitude to the hypotenuse: the test checks both on the 3-4-5 triangle, where they are clearly different points. H and K agree only when the triangle is equilateral, since the isogonal conjugate of H is the circumcenter O and O = G only then. The applet's own name is the one thing about it that the port could not confirm.

## The two walks

Starting the walks at P begins two sequences. Each step drops a perpendicular from the last point onto a side line: the red walk uses BC, CA, AB in turn, the blue walk uses BC, AB, CA. Projection onto a line is an [affine map](wiki:Affine_transformation) whose linear part is `u uᵀ` for a unit direction u; three of them in a row have rank at most one, so after each group of three steps the point lands on a fixed line and the walk settles into a three-point [cycle](wiki:Fixed_point_(mathematics)), one point per side. The test follows both walks for 60 steps, checks every point is on the line it was projected onto, that the walks settle, that three more steps return to the same cycle, and that the circle through the last three blue points really passes through them. The “Reflection” box draws the triangle turned half-way round H, a congruent copy.

:::tip
Drag a corner until the triangle is right-angled: H sits exactly on the right-angle corner. Then start the walks and watch how fast the red and blue points settle.
:::
