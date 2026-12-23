---
game: Nine dots sit where three upright and three sideways lines cross; coloured lines through the dots keep meeting in single points, and there is nothing to win or lose.
howToPlay: Drag any dot and its whole upright and sideways lines move with it. Focus a dot and press arrow keys (Shift for bigger steps), switch Point names and Line names, or press New grid to start again.
---

This is the dual of Pappus' theorem in its most convenient disguise: a square-ish grid of upright and sideways lines. Drag the dots as far as you like and the two coloured triples never split apart. The [cut-the-knot page](https://www.cut-the-knot.org/Curriculum/Geometry/PappusDual.shtml) still embeds the Java applet this port follows.

## The picture the applet draws

The applet opens with upright lines at `W/5`, `2W/5` and `4W/5` (80, 160, 320 on a 400-unit board) and sideways lines at `H-H/5-20`, `H-2H/5` and `H-4H/5` (220, 180, 60). It calls the crossings `A B C` in the first column, `D E F` in the second and `G H I` in the third. A drag sets one x and one y, so the grid stays a grid.

Three red joins (`Ac·Cb`, `Aa·Bb`, `Bc·Ca`) meet at (240, 140) at the start; three blue joins (`Ab·Bc`, `Aa·Cc`, `Ba·Cb`) meet at (32, 252). Here `Ac` means the crossing of upright line `A` with sideways line `c`, and `Ac·Cb` is the line through two such crossings. The page's opening claim that such triplets exist holds; the logic test checked the two drawn triples on a lattice of more than 25,000 grids and over 5,500 random ones, with the largest measured split below `1e-8` board units.

## Why the joins keep meeting

Give the upright lines x-coordinates `x0, x1, x2` and the sideways lines y-coordinates `y0, y1, y2`. A join through `(xi, yj)` and `(xk, yl)` has line coefficients `(yj-yl, xk-xi, xi·yl-yj·xk)`, and three joins are concurrent exactly when the determinant of their three coefficient rows is zero. For each of the two drawn triples that determinant simplifies to zero for *every* choice of the six coordinates, which is the analytic proof the page mentions.

There is a shorter reason. The three upright lines are a pencil through the point at infinity straight up, and the three sideways lines are a pencil through the point at infinity sideways. The [dual of Pappus' theorem](wiki:Pappus%27s_hexagon_theorem) says that joins of corresponding crossings of two pencils concur. Incidence survives any [projective](wiki:Projective_geometry) change of view, so the grid picture proves the slanted one too; that is the [principle of duality](wiki:Duality_(mathematics)) the page invokes. The test also found six non-trivial concurrent triples among all joins of the nine dots, so the page's "more of such concurrencies" is true.

## Two printed triples that fail, and two small changes

The page names two triples: `Aa·Cb, Ba·Cc, Ca·Bb` and `Ab·Ba, Aa·Cc, Bc·Cb`. Under its own convention (capitals for upright lines, lower case for sideways ones) those are the point-pairs `AH, DI, GE` and `BD, AI, FH`. On the opening grid the first triple's crossings land at (176, 204), (224, 196) and (192, 188) &mdash; 49 units apart &mdash; and the second triple's crossings are hundreds of units apart. The logic test tried all 36 ways to name the three upright and three sideways lines on three different grids: neither printed triple is concurrent under any of them. The two triples that really concur are the red and blue ones above.

The applet has no buttons, and clicking empty canvas space moves its dots to negative coordinates because of a bug in the shared hit test. This port ignores such clicks instead; the Point names / Line names buttons only switch labels, and New grid restores the applet's opening spots without changing the chosen view. If two upright lines are dragged onto each other, the corresponding meet is hidden here rather than drawn at infinity.

:::tip
Switch to Line names, drag the middle dot of the bottom row and watch both highlighted meeting points slide while each triple still shares one spot.
:::
