---
game: Three touching circles leave a small curved triangular gap, and smaller circles fill the gaps they leave.
howToPlay: Drag a dot to move a big circle. Use Depth for more layers of small circles, and Fill to colour them solid.
---

Three circles just touch each other, so between them there is a small three-sided gap with curved sides — a [curvilinear triangle](wiki:Curvilinear_triangle). Exactly one circle fits snugly into that gap, touching all three: the inner [Soddy circle](wiki:Soddy_circle). Inside it, three smaller gaps appear, and each of those gets its own snug circle. Repeating this forever leaves a lacy leftover shape: the Apollonian gasket, named for the [Problem of Apollonius](wiki:Problem_of_Apollonius) — finding circles tangent to given circles.

## One circle in the gap, then three smaller gaps

The three big circles are built from points `A`, `B` and `C`. If the distances between the points are `a = |BC|`, `b = |CA|` and `c = |AB|`, give the circles at `A`, `B` and `C` the radii

> `(&minus;a+b+c)/2, &nbsp; (a&minus;b+c)/2, &nbsp; (a+b&minus;c)/2`

Then each pair of radii adds up to the distance between its centres — for example `r<sub>A</sub> + r<sub>B</sub> = c` — so the circles touch but never overlap. Dragging a point changes all three radii at once, which is why the whole picture reshapes itself.

Putting in the gap circle splits the gap into three smaller curvilinear triangles, one by each pair of touching circles. Each new triangle is bounded by three mutually touching circles, so each has its own inner Soddy circle, and that circle is smaller than the one that made its gap. Follow any chain of gaps and the radii shrink towards `0`; the gaps nest down onto points, and those leftover points — including every touch point, which is never removed — make up the gasket. The leftover set is not empty.

This needs three proper circles. If `A`, `B` and `C` line up, the middle radius formula gives `0`: that circle is just a point and there is no triangular gap to fill. On the board, drawing also stops at the chosen depth (1 to 10 layers) and leaves out any new circle of radius 1 or less, so three very small starting circles show no new circle at all, even though the mathematics would continue.

## Finding the gap circle

Suppose the wanted circle has centre `(x, y)` and signed radius `t`, and the three given circles have centres `(x<sub>i</sub>, y<sub>i</sub>)` and radii `r<sub>i</sub>`. Touching all three from outside means

> `(x &minus; x<sub>i</sub>)<sup>2</sup> + (y &minus; y<sub>i</sub>)<sup>2</sup> = (t &minus; r<sub>i</sub>)<sup>2</sup>`

Subtracting the first equation from the other two cancels the squares and leaves two straight-line equations, `x = vt + G` and `y = wt + I`. Putting those back gives one quadratic equation for `t`, and a quadratic has two roots. The root with the smaller radius is the gap circle: its signed radius is negative, its true radius is `|t|`, and its centre lies inside the triangle formed by the three centres.

The other root is a second Soddy circle tangent to all three, but it does not fit in the gap. Sometimes it encloses all three circles; sometimes it touches them from outside in a different pocket. Which happens depends only on the sizes: it encloses them exactly when the three lengths `1/&radic;r<sub>i</sub>` can form a triangle — that is, when the largest is less than the sum of the other two. Three equal circles of radius `R` enclose the friendly case: the gap circle has radius `R(2/&radic;3 &minus; 1)` and the other has radius `R(2/&radic;3 + 1)` around all three.

There is a tidy way to say both answers at once. Write each curvature as `k<sub>i</sub> = 1/r<sub>i</sub>`. Then [Descartes’ circle theorem](wiki:Descartes%27s_theorem) gives the gap circle’s curvature as `k<sub>1</sub>+k<sub>2</sub>+k<sub>3</sub> + 2&radic;(k<sub>1</sub>k<sub>2</sub>+k<sub>2</sub>k<sub>3</sub>+k<sub>3</sub>k<sub>1</sub>)`, and the other circle’s signed curvature is the same expression with a minus sign — negative exactly when that other circle encloses the three, as above.

## Counting the circles

With no cutoff, the counts are clean: level 1 has 1 new circle, level 2 has 3, level 3 has 9, and level `l` has `3<sup>l&minus;1</sup>`. Up to depth `d` that is `1 + 3 + &hellip; + 3<sup>d&minus;1</sup> = (3<sup>d</sup> &minus; 1)/2` generated circles. The board cutoff changes this: a gap whose new circle would have radius 1 or less is left unfilled and not expanded further, whatever depth remains. So at depth 10 the starting picture here stops at 95 circles rather than 29,524, because most branches have shrunk below the cutoff long before level 10.

## A fractal that is not a scaled copy of itself

Some fractals are [self-similar](wiki:Self-similarity): every piece is the whole thing shrunk by one fixed ratio, and then the dimension can be read off from that ratio. The gasket is not like that. The three child gaps shrink by different ratios — in the starting picture the three second-level circles are about `0.44`, `0.40` and `0.38` times the first-level circle — and even from three equal circles, the third level already arrives in two different sizes. No single ratio describes the pieces. Its [Hausdorff dimension](wiki:Hausdorff_dimension) therefore has to be worked out directly; estimates put it at about `1.31`, between `1.300197` and `1.314534`.

:::tip
Try this: drag a point towards the line joining the other two. Watch one big circle shrink away — at the moment the points line up, the gap and everything drawn in it vanish. Then drag off the line and see when the first small circle reappears.
:::
