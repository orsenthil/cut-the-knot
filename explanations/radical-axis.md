---
game: Move C and D around a semicircle and watch the red line through M and N; there is nothing to win or lose.
howToPlay: Drag the three round points, or focus one and press the arrow keys (Shift for bigger steps). Turn names, circles or marks on and off with the buttons.
---

A chord moves, two perpendiculars move with it, and yet their crossing line never changes direction. The applet from Bogomolny's book shows the picture; this page checks the claim behind it.

## The claim on the page

Let C and D sit on a semicircle with diameter AB. E, F and G are the midpoints of AC, CD and DB. The perpendicular from E to AF meets the tangent at A in M; the perpendicular from G to BF meets the tangent at B in N. The page says `MN ∥ CD` and proves it with a [radical axis](wiki:Radical_axis).

The live cut-the-knot page still embeds `RadicalAxis1` in Java and still carries this text and its proof; the Java plug-in no longer runs in current browsers. The logic test checked the claim on an angle lattice inside the applet's own opening range plus 4,000 random pictures with other centres and radii. Measuring the sine of the angle between MN and CD, the largest value was below `1e-7`; no counterexample appeared. Degenerate pictures where the two arc points coincide, or where an intersection becomes parallel and the applet writes NaN, are excluded — there is no line MN to compare then.

## Midpoints and the Varignon parallelogram

The quadrilateral OEFG is the [Varignon parallelogram](wiki:Varignon%27s_theorem) of ACDB: joining midpoints gives a parallelogram, so its diagonals OF and EG share their midpoint O3. Because F is the midpoint of chord CD, the radius OF is at right angles to CD. The same test found both facts on every sampled picture, with a largest relative error below `1e-9`.

E is the midpoint of chord AC, so OE is perpendicular to AC and the angle AEO is a right angle. That puts E on the circle with diameter AO; likewise G lies on the circle with diameter OB. In triangle AOF, O1 is the midpoint of AO and O3 the midpoint of OF, so the [midline](wiki:Midpoint_theorem) O1O3 is parallel to AF. Since EM was built perpendicular to AF, EM is perpendicular to O1O3 too — the last ingredient of the proof.

## Radical axes and the radical centre

For a circle with centre P and radius r, the [power](wiki:Power_of_a_point) of X is `|X − P|² − r²`. Points of equal power with respect to two circles lie on one line: their radical axis. For a circle and a point-circle or a tangent, that axis is their common tangent; here the tangent at A is the radical axis of the big circle c and the circle c1 on AO.

EM is the radical axis of c1 and the little circle c3 with centre O3 and radius O3E: it passes through their common point E and is perpendicular to their centre line O1O3. So M, where EM meets the tangent at A, is the [radical centre](wiki:Radical_center) of c, c1 and c3 and must lie on the radical axis of c and c3. By the same argument N is the radical centre of c, c2 and c3, so N lies on that same axis. Hence MN *is* the radical axis of c and c3. Its direction is perpendicular to the centre line OO3, which lies on OF and is perpendicular to CD: therefore MN is parallel to CD. The test compared all three powers at M and at N over the same samples; the worst difference, scaled by the picture size, was below `1e-8`.

## What the buttons change

The original applet has three checkboxes. *Names* labels the points; *Circles hint* draws the circles on AO, OB and EG and their centre lines through O3; *Statement marks* adds the equal-half ticks, the right-angle corners and a stronger drawing of CD and MN. The buttons here do exactly that and leave the construction untouched. Two small changes: the applet picks the first chord angle at random, while Reset here uses a fixed angle so a fresh picture is repeatable, and dragging is kept inside the drawing instead of letting a point disappear off the canvas.

:::tip
Turn on Circles hint and drag O: watch the three circles change size together while the red line keeps following the chord CD.
:::
