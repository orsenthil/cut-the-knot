---
game: "Drag the corners of a polygon and watch the blue polygon inside it: its opposite sides always stay parallel and the same length."
howToPlay: Drag a corner with a mouse or finger, or focus it and use the arrow keys. Press Cycle to see one balance point at a time, and Hint to join opposite corners.
---

Take a polygon with an even number of corners. Average half the corners, taken in a row: that is a balance point. Do it for every corner and join the balance points in order. However you drag the corners, the blue polygon is always a *paragon*: its opposite sides are parallel and equal. Here is why.

## A paragon

A paragon is a polygon with an even number of sides in which every side has an opposite side that is parallel and the same length. The name is not standard: Kasner and Newman used it in *Mathematics and the Imagination*, and Eves calls the same shape a parpolygon. With 4 sides it is an ordinary [parallelogram](wiki:Parallelogram); with 6 sides, a parahexagon. The cut-the-knot page's theorem says that the balance-point polygon of *any* even-sided polygon is one.

## Balance points

The balance point, or [centroid](wiki:Centroid), of a set of points is their average: add all the x's and all the y's, then divide by how many points there are. The applet offers N from 4 to 20 and averages N/2 corners in a row, with the window centred on corner i, so the orange dot is exactly the balance point of the red half that Cycle highlights. The cut-the-knot page writes the same average starting at `P(i)`; that only renames the corners of the blue polygon, it does not change it.

## Why the opposite sides match

Write `k = N/2` and use the page's numbering, `Q(i) = (P(i) + P(i+1) + ... + P(i+k&minus;1))/k`. Neighbouring averages share almost every term, so they cancel:

> `Q(i+1) &minus; Q(i) = (P(i+k) &minus; P(i))/k`.

Half a turn later, with `i+N` in place of `i`, and using `P(i+N) = P(i)`:

> `Q(i+k+1) &minus; Q(i+k) = (P(i+N) &minus; P(i+k))/k = &minus;(Q(i+1) &minus; Q(i))`.

A vector and its negative have the same length and opposite directions, so every side is matched by the side half a turn away: parallel and equal. That is the whole proof. The logic test checks it numerically for every even N from 4 to 20 on many polygons. With Hint on, the dashed lines are the chords `P(i)P(i+k)` whose differences are exactly these side vectors.

## The diagonals meet

Add the two equations instead of subtracting: `Q(i) + Q(i+k) = 2G`, where G is the centroid of all N corners. So the segment from `Q(i)` to its opposite `Q(i+k)` is bisected by G. All N/2 long diagonals of the blue polygon pass through that one point: they are [concurrent](wiki:Concurrent_lines). The logic test checks this as well, for every even N.

## Why N must be even

With an odd number of corners there is no corner exactly half a turn away, and no opposite side to match. The blue polygon is then generally not a paragon: for N = 5, 7, ..., 19 the test finds that `Q(i) + Q(i+floor(N/2))` is far from `2G`. The cut-the-knot page says N even. The original applet's little number spinner could actually land on odd values, because its wrap-around was off by one; this port keeps that quirk, so you can press &minus; or + until N is odd and watch the matching fail.

:::tip
Try N = 20 and drag one corner far out: the blue polygon still has matching opposite sides, and its long diagonals still cross at one point.
:::
