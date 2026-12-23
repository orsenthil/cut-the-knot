---
game: Move the four corners of a shape and watch two circles appear; there is nothing to win or lose.
howToPlay: Drag a corner, or focus it and press the arrow keys (Shift for bigger steps). Try the line and label buttons, then press Reset to start the picture again.
---

Surprises in geometry are often about things that stay true while you drag a picture. Here two separate circles keep turning up in the same quadrilateral, and they have the very same centre. The live [cut-the-knot page](https://www.cut-the-knot.org/Curriculum/Geometry/PerpBiInQuadri.shtml) still embeds this Java applet; its written [explanation](https://www.cut-the-knot.org/Curriculum/Geometry/PerpBiInQuadriSolution.shtml) is on a separate page, which is where the claims below come from.

## Two circles, one centre

Draw the [angle bisectors](wiki:Angle_bisector) at A, B, C and D. Let X be where the ones at A and B meet, Y where those at B and C meet, and so on. The page says that X, Y, Z and W form a [cyclic quadrilateral](wiki:Cyclic_quadrilateral), and that is what the red circle shows.

Now drop a [perpendicular](wiki:Perpendicular) from each of X, Y, Z and W to the side opposite it: X′ to AB, Y′ to BC, Z′ to CD and W′ to DA. Those four pink lines bound a new quadrilateral. The page claims this one has an [incircle](wiki:Incircle) — the orange circle shown when you press Show incircle — and that its centre is M, the centre of the red circle through X, Y, Z and W:

> `MX1 = MY1 = MZ1 = MW1`

Here X1 is the foot from M to the pink line XX′, and the same goes for Y1, Z1 and W1. Both statements are said to hold for internal bisectors and for external ones, which are at right angles to the internal bisectors. The applet itself starts with the external ones, as this port does.

## Why the distances match

The explanation uses the external lines because they make the angle bookkeeping easier. In the right triangles DWW′ and DZZ′, the angles at D are equal halves of the angle at D, so the other acute angles are equal too: `∠DWW′ = ∠DZZ′`. Since M is the circumcentre of XYZW, `MZ = MW`, so triangle ZMW is isosceles and `∠MZZ1 = ∠MWW1` after subtracting the equal pieces. The two right triangles MZZ1 and MWW1 now have equal angles and equal hypotenuses, so `MZ1 = MW1`. Going round the quadrilateral gives the other three equalities, and therefore one centre for both circles.

## What the test checked

The logic test checked every ordered placement of the four corners on a 3 by 3 lattice (all 9 × 8 × 7 × 6 of them) and 6,000 random quadrilaterals, in both settings. It measured how far W sits from the circle through X, Y, Z, how much the four distances from M to the pink lines differ, and how well each blue ray bisects its corner angle; all scaled errors stayed below `1e-7`. So the page's claims, including "both external and internal", held in every non-degenerate case tested. Shapes with a straight corner or parallel bisectors were counted separately: in those the crossings can run off the board, which is one reason the page prefers the external case. No false claim was found.

Two faithful quirks: the applet's red radius is the average of just the three distances MX, MY and MZ (W is not used, though it lands on that circle), and its orange radius is the average of four distances. Also, the applet has no Reset button and starts with names hidden unless its ShowNames parameter is set; this port adds Reset and shows the names so the figure can be read. The page's closing remark about cyclic quadrilaterals has not been tested here.

:::tip
Try switching between Internal and External, then drag one corner until two pink lines almost line up and watch the red circle rush off the screen.
:::
