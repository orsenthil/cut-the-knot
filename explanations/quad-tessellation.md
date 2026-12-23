---
game: Move the corners of a four-sided shape and watch copies of it cover the board; there is nothing to win or lose.
howToPlay: Drag a round corner, or focus it and press the arrow keys (Shift for bigger steps). Press Copy or Copy and rotate, drag a whole copy, and use the buttons to show angles, medians or the four-copy tile.
---

The original page still embeds the Java applet at 600 by 550 and its article text is unchanged, so this port follows both the page and its bytecode. The live page's three diagrams are not reproduced here; every picture on this page is drawn from the same numbers the logic test measures, including shapes with a dent in them.

## Four corners make a full turn

A [quadrilateral](wiki:Quadrilateral) can be concave, tilted or stretched, but its four inside angles always total 360&deg;: `angle A + angle B + angle C + angle D = 2&pi;`. The logic test confirms that on the opening shape, on squares, rectangles, [parallelograms](wiki:Parallelogram) and trapezoids, and on 220 random convex and concave shapes. The applet's Show angles checkbox is what draws those four arcs; the page says the same 360&deg; is exactly the space around a point in a [tessellation](wiki:Tessellation), and the test finds no exception.

## Why a half-turn partner fits

Let the corners in order be `A, B, C, D`. A [half-turn](wiki:Point_reflection) about the midpoint of `AB` sends `A` to `B`, so the two shapes share that side. Their outside boundary is the [hexagon](wiki:Hexagon) `A, A+B&minus;C, A+B&minus;D, B, C, D`. Opposite sides of that hexagon are parallel and equal in length, which is why copies can be repeated forever: translating it by `A&minus;C` or `B&minus;D` matches a side exactly. The test checks the three parallel-equal pairs, the double area and exact once-only coverage by that lattice on every test shape. The page's remark about a parallelogram being two equal triangles after a half-turn checks out too, and so does the claim that such strips cover the plane.

## The medians make a different grid

Join the midpoints of opposite sides, and also the midpoints of the two diagonals. All three *bimedians* pass through the same point `(A+B+C+D)/4` and are cut in half there, matching the linked bimedians page. The four side midpoints themselves form a [Varignon parallelogram](wiki:Varignon%27s_theorem) of half the original area; repeating those midpoints across the copies produces the congruent grid the page mentions. Show medians draws the two side-to-side bimedians and a dot at their common centre. The test checks bisection and the half-area identity over all 225 shapes.

## Four copies and a faithful quirk

Douglas Rogers' tile puts four copies at one corner. With the corner at `A`, the tile repeats by `u = C+D&minus;A&minus;B` and `v = A+D&minus;B&minus;C`; the test finds the parallelogram `|u &times; v|` has four times the area of one quadrilateral, just as the page says, and that the four copies cover a region exactly once. One bytecode quirk is kept: both Copy buttons always copy the *first* quadrilateral, even after you drag another copy, so pressing Copy and rotate twice gives two identical rotated copies rather than alternating colours. In the applet the small dots disappear after a copy; here they merely dim, so the keyboard handles stay reachable. The extra Reset and four-copy view are presentation additions, not changes to the construction.

:::tip
Try turning on the four-copy tile, then dragging corner `C` down through the opposite side. The dent changes the shape of every tile, but the fourfold grid and the 360&deg; corner total stay exactly the same.
:::
