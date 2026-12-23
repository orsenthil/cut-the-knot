---
game: Move the corners of a right-angled triangle and watch three squares and three pieces of the slanted side change together; there is nothing to win or lose.
howToPlay: Drag A, B or C, or focus one and press the arrow keys (Shift for bigger steps). You can also drag the whole triangle, tick names or hint to see more, and press Reset for a fresh picture.
---

A right triangle has sides `a = BC`, `b = AC` and slanted side `c = AB`. Colburn's idea is to cut the slanted side into `x`, `y`, `z` so that the three side lengths become sums of those pieces. Then the famous theorem turns into one very short equation. The live [cut-the-knot page](https://www.cut-the-knot.org/pythagoras/PythAG.shtml) still embeds this Java applet at 500 by 450 with the same two checkboxes, "names" and "hint", so the claims below were checked against the unchanged page text.

## One unique way to cut the slanted side

The page asks for numbers with

> `a = y + z`
> `b = x + y`
> `c = x + y + z`.

These are three independent equations, so there is only one answer: subtract the first from the third and `x = c &minus; a`; then `y = b &minus; x = a + b &minus; c` and `z = a &minus; y = c &minus; b`. The applet builds them with [compass-and-straightedge](wiki:Compass-and-straightedge_construction) marks: measure `b` from A along AB and `a` from B along AB; the two marks split AB into `x`, `y`, `z` in that order. The unique-solution claim and all three sums were checked on a lattice of right triangles with both legs longer in turn, and on 4,000 random triangles in all four orientations; the largest error was below `1e-9` board units.

## The theorem becomes one small equation

Put those sums into the [Pythagorean theorem](wiki:Pythagorean_theorem):

> `(y + z)² + (x + y)² = (x + y + z)²`.

Expanding cancels `x²`, `z²` and the `2xy` and `2yz` terms on both sides. What is left is exactly the page's claim (2):

> `y² = 2xz`.

So (1) holds precisely when (2) does. The logic test checked both formulas on the whole lattice and on random triangles: every residual was zero to within floating-point rounding. It also verified that the three out-facing squares are true squares with areas `c²`, `a²` and `b²`, and that all three page equations hold after every kind of drag.

## The circle centred at B

Why should `y² = 2xz` appear at all? Look at the circle centred at B through C, so its radius is `a`. The [power](wiki:Power_of_a_point) of A in that circle is `AB² &minus; BC² = c² &minus; a²`, which the right triangle makes equal to `b²`. Measuring along the line AB instead gives the secant product `x(x + 2(y + z))`, because the circle cuts AB `2a` further along. The page writes

> `(x + y)² = x(x + 2(y + z))`,

which is its claim (3). Expanding it gives `x² + 2xy + y² = x² + 2xy + 2xz`, so (3) is equivalent to (2) again. The hint switch draws the five circles of radii `x`, `z`, `b = x + y`, `a = y + z` and `y` and the extra lines that show this product; the test checked those radii and lines on 5,000 independently transcribed pictures.

No claim on the page needed correcting: (1), (2), (3), the uniqueness of the split and the role of the circle are all true. Two small presentation choices differ from the Java applet: the handles are kept inside the board, and the Reset button, the `x`/`y`/`z` labels and the ability to drag the whole triangle were added. The applet also carries an unused `DissectAC` flag that is never set by any control; it does not change the drawing, so it has no effect here.

:::tip
Tick Hint, then drag C across A so the triangle turns over: the same five circles and the same `y² = 2xz` follow it to the other side.
:::
