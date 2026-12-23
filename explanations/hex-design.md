---
game: "Pick two dots on a grid of dots, and two more dots light up: there is nothing to win or lose, just patterns to find."
howToPlay: Click or tap a dot, then a second one. The ring and the dashed ring show the two dots they make. Change the number of dots, or turn wrapping on and off, in the controls below.
---

The dots are the points of the [triangular grid](wiki:Triangular_tiling), and choosing two dots builds a product. The cut-the-knot page for the applet is *Freaky Links*, by William A. McWorter Jr.; its claims are marked below as checked or corrected.

## A turn that makes a product

Write a grid point as `(i, j) = i·u + j·v`, with `u = (1, 0)` and `v` one sixth of a turn anticlockwise from `u`. Let `f` be a sixth of a turn clockwise about the origin: it sends `u` to `u &minus; v` and `v` to `u`. The product of `p = (i, j)` and `q = (k, l)` is `q` turned clockwise about `p`:

> `p * q = p + f(q &minus; p) = (k + l &minus; j, i + j &minus; k)`

That is exactly the pair of index sums the applet computes. Two facts follow at once. First, `p * p = p`: every dot is its own product with itself. Second, `p`, `q` and `p * q` are the corners of an [equilateral triangle](wiki:Equilateral_triangle), and `q * p` is the same triangle on the other side. The page says any two points are corners of *exactly two* equilateral triangles of grid points. **Checked:** the test tries every pair on a wide grid, confirms both products give equilateral triangles, and finds no third grid vertex in a wide window. It also confirms that on the whole grid `p * q` and `q * p` differ whenever `p &ne; q` (the page's word is *anticommutative*).

## Every row is a shuffle

Fix `p`. Then `q &rarr; p * q` is a rotation of the grid, so it is a bijection: every dot appears exactly once in each row of the multiplication table, and likewise in each column. A table with that property is a [Latin square](wiki:Latin_square), which is what makes the grid a [quasigroup](wiki:Quasigroup). The page also states `q * (p * q) = p`, `(q * p) * q = p`, and that left multiplication is an automorphism, `(p * x) * (p * y) = p * (x * y)`. **Checked:** all three identities hold for every triple on the tested range, and the wrapped board's table (below) is a Latin square for every side 3 to 12.

## Wrapping the rhombus round

The *Wrap* switch is the applet's: an index that runs past the edge is taken modulo the side `n`. Java's remainder keeps the sign, so an index that is a negative multiple of `n` lands on `n`, one past the edge &mdash; but a product of two dots of the board never gets that small, so the quirk never shows. What does show: once the board is wrapped, the anticommutative rule can fail. **Checked:** it fails for a side divisible by 3 and holds for every other side from 3 to 12. On a board of side 3, for instance, `(0,0) * (1,1)` and `(1,1) * (0,0)` both come out as `(2,2)`. The page's condition, that the finite grid is anticommutative exactly when `a &minus; b` is not a multiple of 3, is about the coset grid of the next section; this wrapped board is the case `a = n`, `b = 0`.

## The article's finite examples

Starting from `(a, b)` and `(&minus;b, a + b)`, the subgrid `H` they generate has `a&sup2; + ab + b&sup2;` cosets, and the triangular grid folded by `H` is still a quasigroup. The page then claims block design parameters `v = a&sup2; + ab + b&sup2;`, `b = v(v&minus;1)/3`, `r = v&minus;1`, `k = 3`, `&lambda; = 2` whenever `a &minus; b` is not divisible by 3. **Checked:** the coset count is `a&sup2; + ab + b&sup2;` for every `a, b` from &minus;8 to 8; the parameter list holds for six example pairs; every block is distinct and every pair of cosets lies in exactly two blocks. The values `4, 7, 13, 16, 19, 25, 31` are all produced, and `v = 6` never is.

**One slip on the page:** for `a = b = 1` it lists the cosets as `H`, `H + (1, 1)`, `H + (2, 2)`. But `(1, 1)` is one of the vectors that generates `H`, and `(2, 2)` twice it, so all three are the same coset. Its 3 by 3 table is still correct if its three labels are read in the order `H`, `H + (1, 0)`, `H + (2, 0)`. The `a = 2, b = 0` table on the page is correct as printed.

:::tip
Set the side to 3 with Wrap on and pick the dots (0, 0) and (1, 1): both products land on the same dot, because 3 divides 3. Turn wrapping off and pick them again: both products now fall outside the rhombus.
:::
