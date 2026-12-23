---
game: Two circles touch at one point and two straight lines cross them, making four more points; nobody wins or loses.
howToPlay: Drag T, O1, O2, P, S1 or S2, or focus one and use the arrow keys (Shift for bigger steps). Press Names to show or hide the labels, and Reset to put the points back.
---

Move a point. The two circles keep touching at T, and the two lines through P keep cutting them in four places. Those four places always lie on one circle, and the same picture solves a circle-building problem.

## The tangent line is a radical axis

The [power](wiki:Power_of_a_point) of a point X in a circle with centre O and radius r is `OX&sup2; &minus; r&sup2;`. Points with equal powers in two circles form their [radical axis](wiki:Radical_axis). The two circles here pass through T and have centres level with T, so their common [tangent](wiki:Tangent) is the upright line through T. P is kept on that line, so its powers in the two circles are equal: in the starting picture both are 45,796.

## Four crossings, one circle

Line PS1 cuts the left circle at A1 and B1; line PS2 cuts the right circle at A2 and B2. The page says these four points are cyclic: A1, B1, A2, B2 lie on one circle (the printed text repeats A1, and prints PS1 twice, where the diagram clearly means A2 and PS2). The test checks an independent circumcircle through A1, B1, A2 and measures the distance from B2 to it in thousands of random pictures: the largest relative error is below `10<sup>&minus;11</sup>`. The two crossing lines also pass through P, so they are the radical axes of the new circle with the two old ones. All three axes meet at P, the [radical center](wiki:Radical_center).

## Building a circle through two points

Suppose you must draw a circle through A1 and B1 that also touches the right circle. Draw any circle through A1 and B1 that crosses the right circle. Its radical axes with the right circle and with the wanted circle meet at P. The tangent from P to the right circle gives the touching point T, and A1, B1, T then fix the wanted circle. This applet draws that finished construction; the secants through P are the two radical axes.

## What the checks found

The live page still embeds this applet twice, once with names hidden and once with names shown; the port follows the second. The applet builds the third circle from A1, B1 and A2 and takes the mean of the three distances as its radius, so the test checks that B2 lies on that same circle. When a line misses its circle the applet draws no third circle, and the port does the same. A nearly collinear triple makes a huge circle and the power numbers lose digits, but the equalities hold once measured against the largest radius.

:::tip
Try dragging T sideways and watch P follow it; then move S1 until one line just misses its circle.
:::
