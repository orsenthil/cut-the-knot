---
game: Move the corners of a slanted box and watch two circles meet its diagonal; there is nothing to win or lose.
howToPlay: Drag a coloured dot, or focus it and press the arrow keys (Shift for bigger steps). Tick the boxes to show names, the second circle, a line or the other bisector, and press Reset to start over.
---

A circle tucked into one corner of a slanted four-sided box reaches across the box's diagonal. Dan Pedoe's observation says that a circle through the same two crossings can be drawn from the opposite corner, touching the two sides there. This is Urquhart's theorem in another set of words. The [live cut-the-knot page](https://www.cut-the-knot.org/Outline/Geometry/PedoeTheorem.shtml) still has the full proof but now shows a GeoGebra picture; the [2014 archive](https://web.archive.org/web/20140701142956id_/http://www.cut-the-knot.org/Outline/Geometry/PedoeTheorem.shtml) confirms the same page once embedded the Java applet `PedoeTheorem` at 450&times;400, with these four checkboxes. This port follows the applet's construction and the page's text.

## What the drawing builds

The four corner dots keep `ABCD` a [parallelogram](wiki:Parallelogram): its top and bottom sides stay horizontal and equally long. The M dot is held on the [bisector](wiki:Angle_bisector) of the angle at A. The first circle has its centre at M and is [tangent](wiki:Tangent) to `AB` at H and `AD` at G, so its radius is `MH = MG`. Where it cuts the diagonal `BD`, the upper crossing is E and the lower one is F.

One surprise is that the applet starts with no crossings at all: its starting value `coef = 0.6` puts M too close to A, and the checkbox "Show circle" is disabled until the circle meets the diagonal (roughly `coef &gt; 0.639` at the start shape). The logic test checked over 2,500 pictures, including the whole sweep of M, and confirmed both states.

## Why the second circle fits

E and F lie on both circles, so the diagonal `BD` is their [radical axis](wiki:Radical_axis); B and D have equal tangent lengths to the two circles. At D that gives `DU = DG`, and at B it gives `BV = BH`. Pedoe's chain is then `CU = CD + DG = AB + AD - AH = BC + BH`. Since the tangent from B to the second circle has length `BH`, Basil Rennie's lemma makes `BC` tangent to it: the new circle touches `CD` at U and `BC` at V. The test measured every equality in thousands of pictures; the worst error was under `1e-7` times the board's size.

The page states `CU = CD + DG` without a condition. That is true only when U lies outside the segment `CD`, on the far side of D. In the pictures where U falls between C and D, the true relation is `CU = CD - DG`: the test found both kinds and counted them. The chain of equalities above also uses H between A and B and G between A and D.

## The extra feature, and a typo

The page then observes that `U, G, H, V` are [collinear](wiki:Collinear), and that the triangles `UDG`, `GAH` and `HBV` are isosceles with vertex angle equal to the angle at A. Their base angles are all `90&deg; - A/2`, which the logic test checked in every usable picture. The equal base angles at G and H make the vertical angles that put those four points on one line.

The page ends "GH is a continuation of EG and of HV". The test could not confirm the first half: E is up to about 130 board units away from the line `GH`, while the distance from U to that line stays below `1e-8`. The right sentence is that `GH` continues `UG` (and `HV`); "EG" is a typo for "UG".

## Small differences from the applet

The applet's `UpgradePoints` uses `D.x = C.x + (B.x - A.x)` when the top-right corner B is dragged, which breaks the parallelogram that the page's theorem assumes. This port follows the page and uses the minus sign there, so `ABCD` stays a parallelogram for every drag. Handles are also kept a few board units inside the edge, and Reset is a page addition (the applet has no reset button); the checkboxes and their defaults are the applet's own. A circle whose centre runs far off the board is hidden rather than drawn at an enormous radius.

:::tip
Try ticking Show names and Show line, then drag M slowly past the point where E and F appear: watch G, H, U and V stay on one straight line while the two triangles at A and D keep the same angle.
:::
