---
game: "This is a picture, not a game: move the point on the bottom side and watch a new line inside the triangle stay level with that side."
howToPlay: Drag A, B, C or X, or focus a point and use the arrow keys (Shift for bigger steps). Tick Names or Statement to show more, and press Reset diagram to start over.
---

A triangle, two lines through a point on its base, and a segment joining two crossings: the segment always lies flat across the triangle, and its length obeys a neat rule with the two parts of the base. The live [cut-the-knot page](https://www.cut-the-knot.org/Curriculum/Geometry/ParallelsInTriangle.shtml) still embeds the Java applet twice, at 500 &times; 400 with `Show=0` and `Show=1`; this port follows those rules and starts with names on, as in the second copy.

## The construction

Let X be a point on BC. Draw XV parallel to AB (meeting CA at V) and XW parallel to AC (meeting AB at W). Put `D = BV &cap; XW` and `E = CW &cap; XV`. The page's proof uses [similar triangles](wiki:Similar_triangles) to get `EV/AW = CE/CW = EX/BW` and `DV/BD = AW/BW`, hence `EV/EX = DV/BD`. That common ratio puts D and E at the same fraction along VB and VX, so by the [intercept theorem](wiki:Intercept_theorem) (a homothety centred at V) DE is parallel to BX. The logic test checked both ratio chains on 39 positions of X and on more than 4,000 random triangles.

## The reciprocal formula

Affine coordinates make the length easy. Write `L = BC` and `u = BX`, so `CX = L - u`. Solving the two parallels gives `DE = u(L-u)/L = BX&middot;CX/BC`. Dividing by `BX&middot;CX` gives exactly the page's claim

> `1 / DE = 1 / BX + 1 / CX.`

The same algebra gives `DP/DE = BX/CX`, `(BX - DE)/DE = BX/CX` and `EP = BX`, where P is the intersection of AB and DE — the remaining steps of the page's proof. The test verified the formula and the incidences on the whole 39-point lattice and on thousands of random triangles; the largest relative error was below `1e-7`. These are ordinary [reciprocals](wiki:Multiplicative_inverse), not an average: DE is smaller than either BX or CX.

## Where the claim stops

The page says X is "on the side BC", meaning the segment. The applet's own line restriction lets X slide past B or C onto the whole line. There DE is still parallel to BC, but the reciprocal formula fails: for `u = -50` with `L = 300` the measured `DE` is about 58.3 while `1/BX + 1/CX` is about 0.0229, not `1/DE &asymp; 0.0171`. The port keeps that freedom and the status line says plainly when X is past an end. It also keeps the applet's guard that calls a triangle flat when two y coordinates differ by less than one unit, and its habit of leaving the last good drawing in place when a guard trips.

## Small differences from the applet

The original used its canvas pixel size for the starting points (integer divisions: B at `W/5, 5H/6`, C at `4W/5`, A at `0.3B<sub>x</sub> + 0.7C<sub>x</sub>, 30`, X at `2W/3`); the port uses the page's declared 500 &times; 400 board so every device sees the same picture. The Reset diagram button is new: the Java panel had only two checkboxes. Its Statement checkbox adds the dashed red extension of DE and the labels P and Q, exactly as the applet's statement mode does. Three local numbers computed in the applet's `init()` are unused and are not reproduced.

:::tip
Try this: drag X slowly from B to C and watch DE grow to its longest at the midpoint, then shrink again. Drag X past C to see the parallel survive while the formula breaks.
:::
