---
game: Drag the corners of a hexagon and watch a second hexagon appear from the centres of its triangles; there is nothing to win or lose.
howToPlay: Drag a numbered corner, or focus it and use the arrow keys (Shift for bigger steps). Press Hint for guide lines, Cycle to step through the triangles, or New picture to start again.
---

The surprise is that a completely arbitrary hexagon hides a well-behaved one. Cut-the-knot's page still explains the construction, but it no longer embeds the Java applet: it now shows a GeoGebra model. This port follows the archive of the original `Parahexagon.class` applet (a 2013 snapshot of the page embeds it twice), and keeps its two controls and its drawing order.

## What the applet actually draws

Label the corners `P1` to `P6` around a [hexagon](wiki:Hexagon). For each corner `Pi`, the applet's `BaryCenter(i)` averages the three consecutive corners `P(i-1)`, `Pi`, `P(i+1)`, wrapping the indices around the end. That average is the [centroid](wiki:Centroid) of the triangle, and it is called `Qi` here. Joining `Q1` to `Q2` and so on draws the inner blue hexagon.

The two controls are faithful to the applet. *Cycle* has seven positions: at 0 nothing extra is drawn, and at `n+1` it marks the triangle `P(n-1)`, `Pn`, `P(n+1)` and its centroid. *Hint* always adds the three lines from each corner to the corner opposite it, and when Cycle is not 0 it adds the two [medians](wiki:Median_(geometry)) from `P(n-1)` and `P(n+2)` to the midpoint of the shared side `Pn P(n+1)`. One small quirk: Cycle highlights only the first of the two triangles, while the hint medians belong to the pair. Neither control changes the construction. The New picture button is new here: the applet only randomises its corners on startup, placing one in each 60-degree slice of a circle.

## Why the opposite sides match

Moving from one centroid to the next slides the averaging window along by one corner: it drops `P(i-1)` and picks up `P(i+2)`. So

> `Q(i+1) - Qi = ( P(i+2) - P(i-1) ) / 3`

Three steps later the same formula gives `Q(i+4) - Q(i+3) = ( P(i-1) - P(i+2) ) / 3`, because `i+5` wraps to `i-1`. That is exactly the negative of the first vector: three opposite side pairs are parallel and the same length, so the inner hexagon is a [parallelogram](wiki:Parallelogram) analogue with six sides. The page's sharper claim, that the side joining the centres of `P4P5P6` and `P5P6P1` is one third of `P1P4`, is the same formula with `i = 1`.

The logic test checked all these identities on all `9^6 = 531,441` hexagons from a 3-by-3 grid, then on 6,000 continuous hexagons: the largest relative error was below `1e-12`. It also checked the page's statement that a centroid lies two thirds of the way along each median, and verified the 2:1 claim even when the corners are collinear, where the picture collapses but the identity does not.

## From Varignon to a parahexagon

The same sliding-window argument works for any polygon with an even number `2m` of vertices: average each block of `m` consecutive vertices and the resulting `2m`-gon has opposite sides parallel and equal. For a quadrilateral, `m = 2`, those averages are the midpoints of the four sides and the result is the [Varignon parallelogram](wiki:Varignon%27s_theorem), exactly the generalisation the page mentions. The logic test confirmed it on 1,000 random quadrilaterals.

One degenerate case is worth knowing about: the applet finds its median intersection with an old routine that returns a non-number when the two lines are parallel. If you drag three neighbouring corners onto one straight line, the port simply hides that dot instead of drawing a point at infinity; the centroids and the parahexagon are still drawn from the averages.

:::tip
Try Cycle 2 and Hint together, then drag `P4`: the blue side from `Q1` to `Q2` moves by exactly one third of the corner's movement, while the following side, `Q2` to `Q3`, keeps pointing the same way.
:::
