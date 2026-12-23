---
game: Move the corners of a right-angled triangle and watch eight coloured pieces slide from two squares into the third; there is nothing to win or lose.
howToPlay: Drag A sideways, B anywhere, or C up and down, or focus a point and press the arrow keys (Shift for bigger steps). Press Reset to put the right angle back.
---

The live [cut-the-knot page](https://www.cut-the-knot.org/Curriculum/Geometry/Pyth36.shtml) still embeds this Java applet; its only text is the title, "What is it?", "A Mathematical Droodle" and a link to proof #36. That [explanation](https://www.cut-the-knot.org/pythagoras/index.shtml#36) credits the dissection to J. E. Böttcher and notes that Nelsen quoted it in *Proofs Without Words II*, p. 6. The claim to check is the [Pythagorean theorem](wiki:Pythagorean_theorem): the two smaller squares together have exactly the [area](wiki:Area) of the largest one.

## Where the cut point sits

Write `a = |BC|`, `c = |AB|` and `b = |CA|`, with the right angle at B. The applet picks a point on CA at the fraction

> `t = a / (a + c)`, &nbsp; so &nbsp; `|AS| : |SC| = a : c`.

A matching point on the far side of the CA square uses the same fraction. Two other construction lengths, `|CS|` and the corresponding length at the far corner, turn out to be `t·b`. The logic test checked this on more than 3,000 right triangles (a lattice of both leg sizes plus 3,000 random triangles in every orientation): the largest relative error was below `1e-10`. The applet actually averages those two lengths before dividing by `b`; that is harmless for a right angle, but for other triangles the two lengths differ and the average is neither — a faithful quirk of the code, kept here.

## How the eight pieces fit

Four triangles cut from the BC square (two red, two blue) and four cut from the AB square (two green, two yellow) are redrawn inside the CA square. Within each colour the four triangles are congruent. Their areas satisfy

> `red + blue = a²`, &nbsp; `green + yellow = c²`, &nbsp; and &nbsp; `2(red + blue + green + yellow) = b²`.

Each leg square is therefore cut into four pieces, and the eight copied pieces tile the CA square. Together they give `a² + c² = b²`. The test checked the area of every triangle, that each cut triangle lies inside its own square, the congruence of the four triangles of each colour, and the exact area of the tiled square on the same sweep of right triangles.

## Why it is a droodle

Only the opening position has a right angle: A keeps its row, C keeps its column, but B is free, so dragging B breaks the right angle. Then the two averaged lengths are no longer equal, the cut point leaves the `a : c` ratio and the eight pieces stop filling the CA square. The test checked 3,000 randomly placed non-right triangles and found the identities fail in every one with a clearly non-right angle. So the page's unqualified picture is not a proof for every triangle: it proves the theorem precisely when the angle at B is right. This is a [dissection](wiki:Dissection_puzzle) proof for that case, and the green corner on this page tells you when you have it.

:::tip
Drag B down until the green corner vanishes and the pieces visibly stop fitting; then drag B back to where A's row meets C's column and watch the last square fill again.
:::
