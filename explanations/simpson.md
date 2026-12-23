---
game: "This is a picture to explore, not a game to win: a triangle sits inside a circle and a dot P can be moved anywhere."
howToPlay: Drag the blue dots, or focus one and use the arrow keys. Tick the boxes to see the extra lines and names, then try to land P right on the circle.
---

Move P around the triangle and something odd happens: the three little marks where the perpendiculars meet the sides nearly always make a small triangle, but for one special ring of positions they fall onto a single straight line. That line is the [Simson line](wiki:Simson_line).

## The one ring where the feet line up

William Wallace stated it in 1797: the three feet are [collinear](wiki:Collinearity) exactly when P lies on the [circumcircle](wiki:Circumcircle) of ABC, the circle through the three corners. Anywhere else they make an ordinary triangle. The logic test checks this over thousands of triangles and positions: on the circle the area of that triangle is zero to within a trillionth, and off it the area is plainly positive. So the page's central "if and only if" is exactly right.

## The angle chase, and two corrections

The page proves the result with right angles: P lies on the circumcircles of A'BC', A'B'C and AB'C', so the four points of each set form a [cyclic quadrilateral](wiki:Cyclic_quadrilateral), and equal [inscribed angles](wiki:Inscribed_angle) give the chain

> ∠APC = ∠B = ∠A'PC', &nbsp; ∠A'PC = ∠APC' = ∠A'B'C = ∠AB'C'.

Written this way the chain is only true for *directed* angles measured modulo 180°. As ordinary angles two claims on the page need correcting. First, `∠APC = ∠B` holds on one arc cut off by AC; on the other arc the two angles are supplements and add to 180°. Second, the page's ordinary `∠A'B'C = ∠AB'C'` is false for many positions of P — those two angles are supplements, not equal. The logic test finds both cases: on one arc the angles match, on the other their sum is 180°, and the whole chain agrees only once supplements are allowed.

## What the applet actually draws

The Java applet does not wait for the feet to be collinear. It lights the red circle and draws its extended line whenever `|Dist(P,O) - r| &lt; 1` — a band one unit wide around the circumcircle — and that line runs through the first two feet. So within the band, a little off the exact circle, the feet still make a thin triangle even though a long line is already drawn; the theorem's straight line appears only exactly on the circle. The line is clipped to the 400×250 canvas from one edge to the opposite edge (left-to-right or top-to-bottom), never to all four sides at once. Two smaller quirks are kept too: a foot snaps to P when P comes within `√0.1` of a side's first endpoint, and the line is built from A' and B' only, which is harmless exactly on the circle where C' joins them. As a guide the port keeps a faint outline of the circle on screen the whole time (the applet hid it until P reached that band), lights it up at the band, and adds small right-angle corners where the applet drew plain dots at the feet.

## A converse, and what the checks found

The page adds a converse, and the test confirms it: if three circles meet at one point, their three other pairwise intersections lie on one line, and the three centres together with the common point lie on one circle. The logic test rebuilds the feet and the circle a second way, straight from the applet's bytecode (Cramer's rule and a unit-vector projection instead of bisectors), compares them over thousands of drawings, and then checks the theorem, the cyclic quadrilaterals, the angle chain up to supplements, the converse, and both applet quirks in 37 checks in all.

:::tip
Tick "Perpendiculars to sides" and "Pedal triangle", then drag P slowly toward the circle: watch the little triangle flatten into the Simson line, and stop just inside the circle to see the line drawn a little early.
:::
