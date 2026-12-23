---
game: Move the four corners and watch three middle dots stay on one straight line; there is nothing to win or lose.
howToPlay: "Drag A, B, C or D, or focus one and use the arrow keys (hold Shift for bigger steps). Press Hint #1, Hint #2 or Show names to reveal more, and Reset to start again."
---

Drag a corner and the whole picture changes, yet three dots never leave one straight line. This is the theorem of the [complete quadrilateral](wiki:Complete_quadrilateral). The live cut-the-knot page now shows a GeoGebra model instead of the Java applet; the archived page embedded Quadri twice, once plain and once with the Hint #1 and Hint #2 boxes, and this port follows that applet and its page text.

## Four lines, six crossings

Move the handles A, B, C and D. The line `AB` meets `CD` at `F`, and `AD` meets `BC` at `E`. Those four lines have six crossings: A, B, C, D, E and F. The three segments joining opposite crossings — `AC`, `BD` and `EF` — are the diagonals.

The page claims that their midpoints `M = mid(CA)`, `K = mid(BD)` and `L = mid(FE)` lie on one line, called the [Newton-Gauss line](wiki:Newton%E2%80%93Gauss_line). The logic test checked this on 258 valid lattice pictures and more than 3,500 random ones: the worst distance of a midpoint from the line through the other two was below `1e-9` of the board's width. When two opposite sides are parallel, a crossing runs off the picture and the status line says so; the finite midpoints still line up.

## Hint #1: two parallelograms

Hint #1 draws the lines through B parallel to `CD` and through D parallel to `BC`; they meet at V, so `VBCD` is a parallelogram. Likewise the lines through F parallel to `BC` and through E parallel to `CD` meet at H, making `FHEC` a parallelogram. The midpoints of `CV`, `CH` and `CA` lie on a line parallel to `AV`; in the first parallelogram the middle of `CV` is K, and in the second the middle of `CH` is L.

The page's lemma behind this is the area fact from Euclid I.43: in a parallelogram, two lines parallel to the sides cut off equal areas exactly when they meet on the diagonal. The test tried all 121 pairs of tenth-steps and found the converse true too: unequal areas always mean the lines miss the diagonal.

## Hint #2: three ratios

Hint #2 draws `MR || AE`, `KQ || BC` and `LR || CD` to make the triangle `PQR`, with M on `QR`, K on `QP` and L on `PR`. The parallel lines give `RM/MQ = EA/AD`, `QK/KP = CB/BE` and `PL/LR = DF/FC`. In triangle `EDC` the line `AFB` is a transversal, so [Menelaus' theorem](wiki:Menelaus%27_theorem) fixes the product of the right-hand ratios, and the converse puts K, L and M on one line.

One correction to the page's wording: it says the product "equals 1". With ordinary lengths it does; with directed segments, the usual Menelaus convention, the product is `-1`. The test confirmed both statements on more than 2,000 pictures and also checked each of the three ratio equations separately.

## The circles as well

The page ends with a stronger claim: draw the three circles whose diameters are `AC`, `BD` and `FE`. Their centres are exactly M, K and L, and the circles are coaxal: they share one [radical axis](wiki:Radical_axis). Over 1,200 random pictures the centres were collinear and the radical axes from the first circle to each of the other two agreed, so the stronger claim holds too.

Two small changes from the applet: it had no Reset button and no point labels, and it let a handle be dragged to any spot. This port adds Reset, an optional Show names toggle and keeps handles on the board; the construction, the starting positions and both hints are unchanged.

:::tip
Try switching both hints on, then drag D until two opposite lines look almost parallel: watch V and H race off the screen while the three red midpoints still share the blue line.
:::
