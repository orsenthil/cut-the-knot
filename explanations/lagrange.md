---
whatItShows: a smooth curve through every dot on the board &mdash; and how moving just one dot changes all of it.
howToPlay: Drag a dot, or focus it and use the arrow keys. Change how many dots there are, or show one of the polynomials the curve is built from.
---

One curve through any number of dots sounds as if it needs a special rule for each dot. Lagrange interpolation shows that a single polynomial does the whole job &mdash; and the applet lets you take it apart.

## A curve through every dot

Fix N dots with different x positions. There is exactly one polynomial of degree at most N&minus;1 through them. Why at most? If two such polynomials agreed at all N dots, their difference would be a polynomial of degree at most N&minus;1 with N roots, so it would have to be zero everywhere. The logic test checks that the drawn curve passes through every dot for every dot count from 1 to 25 and every polynomial number, and compares it with the page's Lagrange sum, which has degree at most N&minus;1 by construction.

## Lagrange's building blocks

For each dot k define `P<sub>k</sub>(x) = &prod;<sub>j&ne;k</sub> (x &minus; x<sub>j</sub>) / (x<sub>k</sub> &minus; x<sub>j</sub>)`. Every factor is 1 when x = x<sub>k</sub> and 0 when x is another dot, so `P<sub>k</sub>(x<sub>k</sub>) = 1` and `P<sub>k</sub>(x<sub>j</sub>) = 0` for j &ne; k. With `P&prime;<sub>k</sub>(x) = &prod;<sub>j&ne;k</sub> (x &minus; x<sub>j</sub>)` the same polynomial is `P<sub>k</sub>(x) = P&prime;<sub>k</sub>(x) / P&prime;<sub>k</sub>(x<sub>k</sub>)`. Both forms are checked for every dot count and every k. "Show polynomial #k" sets dot k to height 1 and all the others to 0, so the curve it draws is exactly P<sub>k</sub>, stretched to the screen.

## Adding the blocks up

Multiply each block by the height of its dot and add: `P(x) = y<sub>1</sub>P<sub>1</sub>(x) + y<sub>2</sub>P<sub>2</sub>(x) + &hellip; + y<sub>N</sub>P<sub>N</sub>(x)`. At dot k every term except the k-th vanishes and the k-th is y<sub>k</sub>, so the sum passes through all the dots. The applet never builds this sum: it uses Newton's divided differences instead, filling a table where `D[i] = y<sub>i</sub>` and then `D[j] = (D[j] &minus; D[j&minus;1]) / (x<sub>j</sub> &minus; x<sub>j&minus;i</sub>)`, and evaluates with Horner's rule. It is the same polynomial with fewer operations. The test compares the two forms at every pixel column for every setting, and against a literal transcription of the applet's own loops.

## What the screen changes

The dots are rounded to whole pixels, and y grows downward, so the drawn curve interpolates rounded screen positions, not exact mathematical ones. The page calls the starting picture "a parabola": the dots lie on `y = 1/3 &minus; t&sup2;`, and for N &ge; 3 the curve through the exact positions is exactly that parabola. But with one dot it is a single point, with two dots a straight line (not the parabola), and with many dots the rounding pulls the curve far from the parabola between the dots &mdash; Runge's phenomenon. The test measures this: at 23 dots the curve is about 2,500 pixels away from the parabola between the dots. The applet's own quirk is kept too: shrinking the dot count clamps the polynomial number shown but keeps drawing with the old one, and the status line says what is really drawn.

:::tip
Set the polynomial number to 1, then drag one of the other dots: the curve must still pass through 1 at dot 1 and 0 at every other dot.
:::
