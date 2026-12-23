---
game: Move the corners of a right-angled triangle and watch five coloured pieces slide from the two smaller squares into the square on the longest side; there is nothing to win or lose.
howToPlay: Drag A, B or C, or focus one and press the arrow keys (Shift for bigger steps). You can also drag the whole triangle, tick Hint for extra guide lines, and press Reset to start again.
---

The surprising part of this proof is that nothing needs measuring: cut five shapes out of the two smaller squares and they can be moved, without turning or stretching, into the square on the [hypotenuse](wiki:Hypotenuse). The live [cut-the-knot page](https://www.cut-the-knot.org/pythagoras/PythLoomis25G.shtml) still embeds the Java applet at 550 by 500 with fcolor=000000 and bcolor=ffffff, and its text still says the dissection works for all right triangles. This port follows the applet's own construction; the proof is Loomis' geometric #25 and goes back to Versluys (1914).

## Five pieces, two homes

Write `a = |BC|`, `b = |AC|` and `c = |AB|`. *Compute* turns each side a quarter turn to get the corners of three outward squares, then cuts five polygons from the two leg squares. Each polygon is copied by a pure translation into the square on `AB`: the copy keeps the same [area](wiki:Area) and the same shape. So the two small squares together have exactly the area of the big one:

> `a² + b² = c²`.

The logic test checked the page's claim on 1,642 right triangles from a swept angle-and-length grid and seeded random positions, plus a grid test in 60 of them: the five pieces covered both leg squares once and their copies covered the hypotenuse square once, with every area residual below `1e-7 c²`. That is a visual proof of the [Pythagorean theorem](wiki:Pythagorean_theorem), just as the page says. The hint checkbox draws five extra lines that show how the cuts line up; the applet has no messages and no win or loss.

## How the triangle is constrained

Dragging C keeps it on the circle with diameter `AB`, so the angle at C stays right by [Thales' theorem](wiki:Thales%27_theorem). Dragging A or B instead holds the angle at A fixed and rebuilds C from two straight-line intersections. After any point drag the applet checks the orientation of `A, B, C` and swaps the names A and B if it has become positive — the status line says so when that happens. The whole triangle can also be dragged; that only translates it and does not trigger the swap.

## Two places the page is too generous

"All right triangles" is not quite what the applet draws. Its `CollectEqual()` is an empty method, so when the two legs differ by less than half a board unit (an isosceles right triangle, for instance) no pieces appear at all; the logic test asserts that gap rather than hiding it. At extremely thin angles one of the hint lines is sent to NaN because `GeoSDoub.Intersect` treats direction cross products below 1 as parallel; the page does not mention this. The panel's `ShowNames` checkbox is created but never added, so only *hint* is a real option; Reset is an addition for this page. These are faithful applet quirks, not new mathematical exceptions to the theorem.

:::tip
Make one leg much longer than the other, then tick Hint and watch the five guide lines meet at the point where the cuts line up.
:::
