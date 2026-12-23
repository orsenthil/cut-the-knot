---
game: Drop lines from one point to the three sides of a triangle, then look where three new lines meet; there is nothing to win or lose.
howToPlay: Drag A, B, C or P to change the picture, or focus a dot and use the arrow keys. Tick the Show boxes to see right angles or matching angles, and press Reset to start over.
---

Move P around and the little triangle of feet changes shape, yet three lines drawn from A, B and C still meet at one dot. That dot turns out to be P's mirror image in a very precise sense.

## What the original page claims

The page states two results. First, the [pedal triangle](wiki:Pedal_triangle) A'B'C' of a point P is orthologic to ABC: the perpendiculars from A, B and C to the opposite sides of A'B'C' meet at one point P'. Second, P' is the [isogonal conjugate](wiki:Isogonal_conjugate) of P. The live cut-the-knot page now shows no embedded Java applet; an archived 2012 copy of the same address embeds `CODE="OrthologicPedal"` with `width="600" height="450"`, and that is the construction ported here. This is *not* the claim of OrthologicQuadri, a sibling applet about a convex quadrilateral: there the perpendicular through the orthocenter of one triangle to a constructed line passes through the orthocenter of the other. Same theorem, different figure.

## Why the three perpendiculars meet

A', B' and C' are the feet of the perpendiculars from P to BC, CA and AB, so those three lines already meet at P. [Maxwell's theorem](wiki:Maxwell%27s_theorem) says that when the perpendiculars from the vertices of one triangle to the sides of another are concurrent, the perpendiculars the other way round are concurrent too. The logic test checks the converse direction directly: the applet draws the line from A to its foot on B'C' and the line from B to its foot on A'C', calls their intersection P', and the third line through C is then measured, never assumed, over a grid and hundreds of random drags. Its worst residual was below `1e-7`.

## Why P' is the isogonal partner

In the quadrilateral AB'PC', the angles at B' and C' are right angles, so it is [cyclic](wiki:Cyclic_quadrilateral). The angles `APC'` and `AB'C'` subtend the same chord and are equal, or supplementary when P and B' sit on opposite sides of that chord; their sines agree. The right triangles `APC'` and `AB'X` (where X is the foot from A to B'C') are therefore similar, giving `∠C'AP = ∠P'AB'`. Since C' lies on AB and B' lies on AC, the lines AP and AP' make equal angles with the two sides at A. The same argument works at B and C. Tick "Show statement 2" to see the equal arcs; the test compared them at all three corners by reflecting each line in the angle bisector.

## Three special points and one exception

Isogonal conjugation swaps the [circumcenter](wiki:Circumcenter) and the [orthocenter](wiki:Orthocenter), and fixes the incenter. The test started P at each of those points over 120 triangles and recovered exactly those partners. There is one honest exception: when P lies on the circumcircle, the three feet collapse onto the [Simson line](wiki:Simson_line), the two lines used to define P' are parallel, and the applet's intersection returns non-finite coordinates - its finite-intersection test rejects a determinant below one. The port keeps that behaviour instead of inventing a point at infinity.

:::tip
Try starting with P at the middle of the board, then drag it onto the circle through A, B and C: watch the three feet straighten out and P' disappear.
:::
