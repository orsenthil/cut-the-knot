---
game: Move the three corners of a right-angled triangle and watch how pieces of the squares on its sides fit together; there is nothing to win or lose.
howToPlay: Drag A, B or C, or focus one and press the arrow keys (Shift for bigger steps). Tick names, colors or hint to see more, and press Reset for a fresh triangle.
---

A square on the slanted side of a right triangle has exactly the same area as the two squares on the other sides put together. Perigal's picture shows this by cutting one of those two squares into four pieces and sliding them across. The live [cut-the-knot page](https://www.cut-the-knot.org/pythagoras/Perigal.shtml) still embeds this same Java applet twice, and its explanation is unchanged, so the claims below are checked against that text.

## What the page says to look for

Write the two shorter sides as `a` and `b`, with `b &gt; a`, and the slanted side as `c`. The page draws two lines through `M`, the middle of the square `ACB<sub>c</sub>B<sub>a</sub>` on side `b`: one runs alongside the slanted side and one across it. It claims each piece of those lines inside the square is `c` long, split by `M` into two halves of `c/2`. The logic test checked this on 6,100 right triangles covering both dissection branches and all four orientations; the largest error was below `1e-9` of `c`.

The page also says the perpendicular from `M` to `CB<sub>c</sub>` lands halfway along that side. It does: the triangle made by `M`, that foot and the cut point has sides `a/2`, `b/2` and `c/2`, a half-size copy of the original triangle. If the other leg is longer, the applet swaps to the mirror construction and the same half-size triangle uses the other side; the test checked that branch too.

## Where the side lengths come from

Each side of the square on `b` is cut into two lengths

> `(a + b)/2` and `(b - a)/2`.

That is exactly what the four cut points do, whichever end of the side you measure from. Their difference is

> `(a + b)/2 - (b - a)/2 = a`,

so a square of side `a` is waiting to appear. The test measured all eight side pieces on every sampled triangle and confirmed the two lengths as an unordered pair; the page does not say which end gets the longer one, and indeed it changes when the triangle is turned around.

## Why the four pieces fit

The square on `b` is divided into four equal pieces, each of area `b²/4`. The applet translates each piece, without turning or stretching it, so that together with the new `a`-square they fill the square on `c` exactly. That gives

> `4 × b²/4 + a² = c²`, &nbsp; that is, &nbsp; `a² + b² = c²`.

This is a [dissection](wiki:Dissection_puzzle) proof of the [Pythagorean theorem](wiki:Pythagorean_theorem): no similar triangles or algebra are needed, just equal [areas](wiki:Area) and pieces that move rigidly. The test checked that the four original pieces cover the longer leg's square, that the four moved pieces plus the central `a`-square cover the `c`-square, and that every moved piece is a translate of its original.

## Small faithful details

The applet constrains A to slide horizontally and B vertically, while dragging C moves both of them so the right angle survives; it has three checkboxes, *names*, *colors* and *hint*, all off at first. *Hint* draws the segment `MH` and puts matching ticks on the four sides of the `c`-square. It has no reset button, so the Reset here simply restores the opening triangle and keeps your checkbox choices. Two quirks are kept: at `a = b` the strict `b &gt; a` test takes the other branch, and a very thin triangle makes the applet's fixed `|determinant| &lt; 1` parallel test discard the cut points, so the status line asks you to drag the corners apart.

:::tip
Tick Colors, drag C across to the far side of A, then drag B through the point where the longer leg changes: watch which square is cut and where the central `a`-square appears.
:::
