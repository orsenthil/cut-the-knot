---
game: "This is a picture, not a game: join the middle of each side of a four-sided shape, and the four dots always make a shape with opposite sides parallel."
howToPlay: Drag the corners A, B, C and D, or focus a corner and use the arrow keys. Tick Show diagonals to see the two lines the middle shape copies.
---

Drag a corner anywhere you like — even far away, even so the shape dents inwards or crosses itself — and join the middles of the four sides. The four dots stubbornly form a parallelogram, with sizes you can predict exactly before you draw it.

## Why the middle figure is a parallelogram

Call the quadrilateral ABCD and the side [midpoints](wiki:Midpoint) E on AB, F on BC, G on CD and H on DA. In triangle ABC, the segment EF joins the midpoints of two sides, so by the [midpoint theorem](wiki:Midpoint_theorem) it is parallel to the diagonal AC and half as long. In triangle ADC the segment GH does the same job. So EF and GH are equal and parallel. The other pair, FG and HE, are likewise parallel to diagonal BD and half its length. A quadrilateral with both pairs of opposite sides equal and parallel is a [parallelogram](wiki:Parallelogram): that is EFGH, every time.

## Its perimeter is the sum of the diagonals

Each side of EFGH is half of one diagonal of ABCD, so adding the four sides counts each diagonal twice at half size:

> `perimeter(EFGH) = AC/2 + BD/2 + AC/2 + BD/2 = AC + BD`

The sum is the diagonals of the quadrilateral itself. It is not the sum of EFGH's own diagonals EG + FH: for a 300 by 100 rectangle, AC + BD is about 632, while EG + FH is only 400. Because the side lengths are just lengths, this perimeter equality holds for any quadrilateral at all — convex, dented, or even crossed over itself.

## Its area is half — with one care

For a [convex](wiki:Convex_polygon) quadrilateral, the [area](wiki:Area) of EFGH is exactly half the area of ABCD: the four corner triangles outside EFGH add up to the other half. The same halving still holds for a dented (concave) quadrilateral. What needs care is a crossed, bow-tie quadrilateral: there the two signed areas still halve — signing an area by the direction you walk round the shape, as in the [shoelace formula](wiki:Shoelace_formula) — but adding the areas of the two lobes of the bow-tie does not give twice EFGH. So "half the area" is an ordinary-area statement only when the quadrilateral does not cross itself.

## The two middle lines share a centre

The diagonals of EFGH join midpoints of opposite sides: EG and FH. They cut each other exactly in half, at the average of the four corners, `(A + B + C + D) / 4` — the [barycenter](wiki:Barycenter) of four equal weights placed at the corners. This is true for every quadrilateral, crossed or not. In three dimensions the same averaging works for a tetrahedron: the three lines joining midpoints of opposite edges all pass through, and are halved at, the centroid of the four vertices.

:::tip
Drag D far past the opposite side so the shape crosses itself, then tick Show diagonals: the middle figure is still a parallelogram, and its perimeter is still AC + BD.
:::
