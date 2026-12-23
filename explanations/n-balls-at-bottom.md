---
game: "Equal balls sit in a rack, and more are stacked above until just one fits: see where its centre lands."
howToPlay: Drag a bottom ball, or focus it and move it with the arrow keys. Change the count and spacing, and tick Hint to see how the layers join.
---

Stack equal [circles](wiki:Circle) in rows and the top one seems to find the middle of the rack all by itself. Even moving a bottom ball leaves that landing point put.

## How the rows are built

Every ball in a higher row touches the two below it. Its centre is therefore on the perpendicular bisector of their centres, and when the two lower balls touch, the three centres form an [equilateral triangle](wiki:Equilateral_triangle). For radius `r` the upper centre sits `r` across and `r&radic;3` above the lower pair. Repeating this makes rows of `N, N&minus;1, ..., 1` balls.

## Where the top ball lands

Let the first and last centres of the bottom row be `L` and `R`, touching the two walls of the rack. Each new centre is a [midpoint](wiki:Midpoint) calculation on the row below, so after all the layers the top centre is a weighted average of the bottom centres. In a tightly packed row those weights are [binomial coefficients](wiki:Binomial_coefficient), and

> `x_top = (&sum; C(N&minus;1, i) x_i) / 2^(N&minus;1) = L.x + (N&minus;1)r = (L.x + R.x)/2`

So the top centre lies above the middle of the base, at the same distance from the two end centres — A. Brown's circle-stacking theorem. The logic test confirms it for every `N = 3..10` and every slider setting with a complete pyramid, and after thousands of random drags. It survives gaps too: the calculation uses the perpendicular bisector of each pair, not only the horizontal midpoint.

## The heavy broken lines

Tick Hint to see the chain joining the first ball of each layer and the chain joining the last ball of each layer. When the bottom row is snug, each step along the left chain is the same translate `(r, &minus;r&radic;3)`; the right chain is its [reflection](wiki:Reflection_(mathematics)) in the vertical line through the middle. That is the page's stronger claim, and the test checks it for every `N = 3..10`. With gaps in the row the two chains need not match, although the top ball still lands in the middle.

## A quirk of the Java slider

The page describes a rack holding `N` bottles but not `N+1`. The applet's radius formula is `r = W/(2(N+1)) + (W/(2(N+1)) &minus; W/(2N)) &times; p/100` with `p` from 0 to 105, so raising `p` makes the balls *smaller*: at `p = 0` the rack holds `N+1` balls snugly, and no setting makes the rack in the page's theorem. This port keeps the original formula and range. Two more Java quirks stay: `DownTangentToTwo` has the same code as `TangentToTwo`, and centres less than one unit apart are returned unchanged instead of being intersected. When a gap is wider than `4r` no ball can bridge it; the applet has nothing to draw, and this page says so in the status line.

:::tip
Try dragging one bottom ball far from its neighbours: the broken lines change, but the top ball stays above the middle. Then press New diagram to put the row back.
:::
