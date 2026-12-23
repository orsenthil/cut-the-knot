---
game: "This is a picture, not a game: drag the dots to move four lines and watch where the special points of the triangles they make end up."
howToPlay: "Drag a dot, or focus it and use the arrow keys. Tick a box to show a triangle's heights, middles or the lines through its special points."
---

Three lines meet at A and a fourth line cuts them at D, C and B. Any three lines make a triangle, and each triangle has three famous points; draw a line through each point parallel to the side the triangle leaves out, and all three lines meet in one point - and that point is always on the line BD. That is the claim of the cut-the-knot article "Siamese Triangles II", and the logic test checks it numerically over a whole grid of line directions and positions.

## Four lines, four triangles

Four lines, no two parallel, form a [complete quadrilateral](wiki:Complete_quadrilateral): every choice of three of them is a triangle, so there are four. Here three lines pass through A, so one of the four triangles is just the point A, and the picture shows the other three: ABC, ACD and ABD. Each has an [orthocenter](wiki:Orthocenter) H (where its altitudes meet), a [circumcenter](wiki:Circumcenter) O (where its perpendicular bisectors meet, the center of the circle through its corners) and a [centroid](wiki:Centroid) G (its balance point, the average of the corners). The three always lie on one line, the [Euler line](wiki:Euler_line) of the triangle.

## The claim

Through the orthocenter of ABC draw the line parallel to AD, and through the orthocenter of ACD the line parallel to AB: they meet on BD. The same holds with the circumcenters and with the centroids in place of the orthocenters. The applet's third triangle ABD, with its parallel to AC, also passes through that meeting point. The logic test checks all of this on a systematic grid of every combination of four line directions (in 22.5 degree steps) and four distances of the fourth line from A - 3360 configurations - and finds no exception wherever the centers exist.

## Why it is true: the centroid

Write points as vectors with A at the origin. Since B, C and D are on one line, the point `X = (B + C + D) / 3` is on that line too. But `X - G(ABC) = (D - A)/3`, so X lies on the line through G(ABC) parallel to AD; `X - G(ACD) = (B - A)/3`, so it lies on the parallel to AB; and `X - G(ABD) = (C - A)/3`, on the parallel to AC. One point, all three lines - the centroid case in one line of algebra.

## Why it is true: circumcenter and orthocenter

Put A at `(0, a)` and the line BD on the x-axis, with `B = (b, 0)`, `C = (c, 0)`, `D = (d, 0)`. A short computation gives `H(ABC) = (0, -bc/a)` and `O(ABC) = ((b+c)/2, (bc+a&sup2;)/(2a))`. The line through H parallel to AD cuts the x-axis at `-bcd/a&sup2;`, which is perfectly symmetric in b, c and d - so the parallels through the other two orthocenters cut it at the same point. The O-parallels meet at `(b+c)/2 + d(bc+a&sup2;)/(2a&sup2;)`, and the ACD formula `(c+d)/2 + b(cd+a&sup2;)/(2a&sup2;)` is the same expression with b and d swapped, so it gives the same value. So all three families meet on BD, exactly, for every position of the line.

:::tip
Drag A high above and the fourth line close: the meeting point slides along BD, but never leaves it. Tick "Parallels through H" and watch the three dashed lines swing round one point.
:::
