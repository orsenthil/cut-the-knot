---
game: "Break a stick in two places. Each pair of break points is a point in a square: find where the three pieces make a triangle, and how often that happens."
howToPlay: Drag the point P. Or choose an experiment and break sticks at random to see where the points land.
---

Break a stick of length 1 at two points, `x` and `y`, measured from its lower end. Each experiment is one point `P = (x, y)` of a unit square, in [Cartesian coordinates](wiki:Cartesian_coordinate_system). (The [triangle version](../stick-in-three/) of this puzzle uses trilinear coordinates instead.)

## The pink triangles

If `x &lt; y` the pieces are `x`, `y &minus; x` and `1 &minus; y`. The three [triangle inequalities](wiki:Triangle_inequality) come down to

> `x &lt; 1/2, &nbsp; y &minus; x &lt; 1/2, &nbsp; 1 &minus; y &lt; 1/2`

and the same with `x` and `y` swapped. Those points fill the two pink triangles, which join the centre of the square to the midpoints of two neighbouring sides. They cover `1/4` of the square. In the one-step experiment P is spread evenly over the square, so the chance of a triangle is `1/4`.

## Two steps: why not 1/3?

Break once at `x`, then break the longer piece. Points where the shorter piece was broken second (the green triangles, another quarter) can no longer happen. Pink is `1/3` of the rest, so the answer looks like `1/3`. But it is not: the second break is spread over a piece shorter than the stick, so P is no longer even. Break 1000 sticks and the dots crowd near the sides. When the first piece has length `h &lt; 1/2`, the chance is `h/(1&minus;h)`, and averaging gives

> `2 &int;<sub>0</sub><sup>1/2</sup> h/(1&minus;h) dh = 2 ln 2 &minus; 1 &asymp; 0.386`

## Asimov's thorn

Daniel Asimov always breaks the left piece again, at a fraction `y` of its length. Then the pieces are `xy`, `x(1&minus;y)` and `1&minus;x`, and `(x, y)` is uniform in the square. The triangle region is a thorn between the line `x = 1/2` and the [hyperbolas](wiki:Hyperbola) `xy = 1/2` and `x(1&minus;y) = 1/2`, with area `ln 2 &minus; 1/2 &asymp; 0.193`. The original page offers this as the answer to the two-step problem. But breaking the left piece means half the time breaking the shorter one, so it answers a different question: which piece is broken is left to chance. Breaking always the longer piece doubles it to `2 ln 2 &minus; 1`. The logic test measured the regions and both chances on a fine grid, and ran 100,000 experiments of each kind.

:::tip
Choose the two steps experiment and break 1000 sticks a few times. Where do the dots crowd, and where are there none at all?
:::
