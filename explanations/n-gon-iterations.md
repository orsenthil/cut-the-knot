---
game: A point hops again and again toward the corners of a polygon. Where does it end up?
howToPlay: Tap anywhere on the board to start the hopping point. Drag the corners, change N, Rn or Rd, or tick Show hint.
---

A point hops toward the corners of a polygon in turn, each time a fixed fraction of the way. However far it starts, the trail settles onto a small repeating cycle of N spots. Two ideas explain it: each whole lap shrinks every distance, and the resting spots are weighted means of the corners.

## One lap shrinks everything

Let the corners be V<sub>0</sub>, V<sub>1</sub>, …, V<sub>N−1</sub> and let the point be p. One step toward a corner V is

> `p' = (Rd · p + Rn · V) / (Rn + Rd)`

A whole lap is N such steps, one per corner, and it is an affine map `p ↦ M p + b` with `M = (Rd / (Rn + Rd))<sup>N</sup>` times the identity. Since `Rd &lt; Rn + Rd`, that factor is less than 1: any two starting points get closer every lap, so the walk converges to one N-cycle whatever the start, by the [fixed point theorem](wiki:Banach_fixed-point_theorem). The logic test measures that factor for every N and a grid of rates.

## Where the cycle rests

Write `a = Rn/Rd + 1`. The resting point just before the walk heads for corner i is

> `(V<sub>i</sub> + a V<sub>i+1</sub> + … + a<sup>N−1</sup> V<sub>i+N−1</sub>) / s`, where `s = 1 + a + … + a<sup>N−1</sup>`.

For a triangle this is `(A + aB + a²C)/s`, and with Rn = Rd (a = 2) it is `(A + 2B + 4C)/7`: exactly the first formula on the cut-the-knot page. The test recovers the same spot without this formula, by solving the lap map with Gaussian elimination, for every N and rate.

## The hint lines and the cevian

Show hint draws from each corner V<sub>i</sub> a line to the weighted mean of all the other corners, `H<sub>i</sub> = (a V<sub>i+1</sub> + … + a<sup>N−1</sup> V<sub>i+N−1</sub>) / (s − 1)`. The cycle point is `D<sub>i</sub> = (V<sub>i</sub> + (s − 1) H<sub>i</sub>) / s`, so it lies on that line. For a triangle, H<sub>0</sub> is where the [cevian](wiki:Cevian) from A meets BC, and |BH<sub>0</sub>| : |H<sub>0</sub>C| = a : 1. The test checks all of this over the whole rate grid, and checks that the limit triangle has exactly 1/7 of ABC's area at Rn = Rd.

## Checked against the page

The cut-the-knot page's formulas for the triangle, and its cevian ratio a : 1, hold for every rate the test tried. The page prints the third point of the half-way cycle as `(C, 2A, 4B)/7` with commas; that is a typo for `(C + 2A + 4B)/7`, which is what the pattern and the applet give. The page also says clicking right of a number's centre raises it and left lowers it: the applet's split number control. Here the same values are set with − and + buttons, with N in 3…25 and Rn, Rd in 1…1000. The N-gon case is the same formula with N terms: s is a [geometric series](wiki:Geometric_series), `s = (a<sup>N</sup> − 1)/(a − 1)`.

:::tip
Try N = 3 with Rn = Rd = 1 and watch the three resting spots; then raise Rn and see the cycle move toward the corners the walk heads for. Tick Show hint to see the lines the resting spots sit on.
:::
