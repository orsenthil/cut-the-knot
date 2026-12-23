---
game: This picture shows two honeycomb patterns built from the same right triangle; there is nothing to win or lose.
howToPlay: Choose Triangle, Demonstration, Stationary or Moving. Drag a corner to change the triangle, drag the small handle to slide one pattern, or press Reset to start over.
---

The page calls this Proof #38: two different [tessellations](wiki:Tessellation) of the plane are laid over one another. Every hexagon in one pattern lines up with a hexagon in the other, and removing the same two triangles from both leaves the squares on the sides of a right triangle. The live cut-the-knot page still contains the original `&lt;applet code="PythHexLattice" width=400 height=400&gt;` tag, but browsers no longer run Java, so this port follows the class files; no page text has changed.

## One lattice, two kinds of hexagon

The applet places one hexagon at every point of the same lattice. With legs `a` and `b`, the two steps are

> `u = (-a, b)` &nbsp; `v = (a + b, a)`

A cell at index `(i, j)` is centred at `i·u + j·v`, and cells with an even `i + j` are filled. The straight cell is a [hexagon](wiki:Hexagon) whose opposite sides are equal and parallel — a [parahexagon](wiki:Parallelogram) — with side lengths `a, c, b, a, c, b`. The skewed cell is an L-shaped hexagon with sides `a, a, b, b, a+b, a+b`. The page says one tessellation is by parahexagons; that is true of the straight one only. Both patterns share the identical lattice, which is why one can be slid across the other and matched cell for cell.

## Why the areas are the same

Each of the two lattice steps spans a parallelogram of area `|det(u, v)| = a² + ab + b²`. Both hexagons have exactly that [area](wiki:Area): the logic test checks it for every whole-number pair `1 ≤ a, b ≤ 100`, and samples the fundamental cell to confirm that each tessellation covers it once with no gaps or overlaps.

The straight hexagon cuts into a square of side `c` and two right triangles of area `ab/2`. The skewed hexagon cuts into an `a`-square, a `b`-square and two copies of that same triangle. Taking the two triangles away from equal hexagons therefore leaves

> `a² + b² = c²`

which is the [Pythagorean theorem](wiki:Pythagorean_theorem). The page's claims — equal hexagon areas, parahexagons in one pattern, matching lattices, and the proof after removing two triangles — all checked out; none needed correcting.

## Small faithful quirks

The applet draws the skewed overlay over three times the span of the straight pattern, keeps the two legs as whole rounded pixel distances, and paints the superposition with XOR so the lines invert where the patterns cross. This port keeps the first two exactly; for the third it uses translucent tints that read in both themes. Dragging the overlay is done with one focusable handle rather than by pressing anywhere on the canvas, and Reset is a new button — the applet only had the four checkboxes. A leg of zero makes the original divide by zero; here the lattices simply disappear until the leg grows again.

:::tip
Try Demonstration, slide the overlay with the arrow keys until a pair of hexagons lines up, then switch between Stationary and Moving to see which squares each one hides.
:::
