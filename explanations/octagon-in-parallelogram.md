---
game: "This is a picture, not a game: eight lines inside a four-sided shape always cut out the same share of the whole."
howToPlay: Drag a corner, or focus one and use the arrow keys. Press 1 or 2 to colour the pieces, tick Names to label the points, and press Reset diagram to start over.
---

Take a parallelogram, mark the middle of each side and join every mark to the opposite corners. Eight lines cross to enclose an octagon. Drag a corner and the octagon changes shape, but its share of the whole never changes. The page says that share is `1/6`; here is the reasoning, and what the logic test actually verified.

## Where the eight points sit

Let M, N, P, Q be the [midpoints](wiki:Midpoint) of AB, BC, CD, DA. The line DM is a [median](wiki:Median_(geometry)) of triangle ABD, and the diagonal AC is another. They meet at the [centroid](wiki:Centroid) X1, which lies two thirds of the way from D to M: `DX1 : X1M = 2 : 1`. The same holds for X3, X5 and X7. Meanwhile X2 is the centre of the small parallelogram ABNQ, so it halves both AN and BQ; X4, X6 and X8 work the same way. The original applet numbers these points X[0] to X[7]; the labels on this page use the page's X1 to X8.

## Solution 1: subtract the outside pieces

Eight triangles fill the rest of the parallelogram. The four like BNX2 have area `1/8` of the whole, and the four like MBX1 have area `1/12`. Subtracting them leaves<br>`1 - 4/8 - 4/12 = 1 - 1/2 - 1/3 = 1/6`.<br>Press 1 to see those two kinds of [triangles](wiki:Triangle) shaded: one colour marks the eighths, the other the twelfths.

## Solution 2: the inner parallelogram

The points X1, X3, X5 and X7 form a [parallelogram](wiki:Parallelogram) of area `1/9`. Its centre is O, the centre of ABCD. Each of the four triangles between it and the octagon, such as X1X2X3, is half of a quarter of that ninth, so the four together add `4 × 1/4 × 1/9 × 1/2 = 1/18`. Hence `1/9 + 1/18 = 3/18 = 1/6`. Press 2 to see this decomposition and the point O.

## Is the claim always true?

Yes. The logic test checks the exact ratios on the starting shape, squares, rectangles, slanted and very thin parallelograms, and 1500 generated ones; it also compares every midpoint, X point, shaded triangle and drawn line with a second transcription of the applet's own bytecode. The page's last note claims a sixth for any convex quadrilateral when X2, X4, X6, X8 are redefined as midpoints of OM, ON, OP, OQ and the odd X as the indicated line crossings; that too held on over 1500 convex quadrilaterals, a fact that rests on [Varignon's theorem](wiki:Varignon%27s_theorem). This is separate from the related Octagon by Overlap applet, which reaches the same sixth by counting overlapped regions rather than by medians. The live cut-the-knot page still embeds the old Java applet, which modern browsers no longer run, so the behaviour here was read from the archived class files.

:::tip
Press 1 and drag a corner far away: each shaded triangle keeps its 1/8 or 1/12 share, and the octagon stays at 1/6.
:::
