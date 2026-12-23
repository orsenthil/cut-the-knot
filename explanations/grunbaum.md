---
game: A dot slides along one side of a triangle and drags five more points with it; there is nothing to win or lose.
howToPlay: Drag the dot along the side, or focus it and use the arrow keys. The buttons jump it to the middle or back to the start.
---

A dot slides along one side of a triangle and five more points follow it. The closed path they make never changes its total length. Here is why, and what it has to do with star polygons.

## Six points from one number

Name the corners `A` (top), `B` (lower right) and `C` (lower left). The dot sits at `t` of the way from `B` to `A`, so `t = 0` is `B` and `t = 1` is `A`; write `u = 1 - t`. Each corner of the path is a mix of the triangle's corners, like `At + Bu` (meaning `t` of `A` plus `u` of `B`), and the six are

> `At + Bu, &nbsp; At + Cu, &nbsp; Bt + Cu, &nbsp; Au + Bt, &nbsp; Au + Ct, &nbsp; Bu + Ct`

and then `At + Bu` again, which closes the path. Every corner's two weights add to 1, so it lies on a side: these are [barycentric coordinates](wiki:Barycentric_coordinate_system).

Now measure the edges by subtracting neighbours. The first edge is `(At + Bu) - (At + Cu) = u(B - C)`, which is `u` times a side of the triangle. Going round, the six edges have lengths `us, ts, us, ts, us, ts`, where `s` is the side: three of each. The total is `3(us + ts) = 3s`, whatever `t` is. The line under the picture shows it never moves.

At `t = 1/2` we have `u = t`, so the first corner equals the fourth, the second the fifth and the third the sixth: only the three side midpoints are left, and the path is the [medial triangle](wiki:Medial_triangle) walked twice. Each of its edges is `s/2`, so the total is still `3s`.

## A triangle twice, or one hexagon?

At `t = 0` the six corners land on the triangle's three corners, two at a time, and three of the six edges shrink to zero. You could call that a triangle. But slide `t` a little and the doubled corners separate smoothly: nothing jumps, and no corner is ever created or destroyed. Is the picture at `t = 0` a different object from the one just beside it?

Grünbaum's answer, in the article the page draws on, is no: it is one polygon whose corners happen to overlap. Ban overlapping corners, he says, and a single continuous family would shatter into many fragments, each a different polygon. Keeping them, the family stays whole. The dot on this page is that slide: from `B`, through the midpoint triangle, to `A`.

## Star polygons {n/d}

For a regular `n`-gon whose sides skip `d` corners at a time, the notation is `{n/d}`: `{5/2}` is the pentagram. When `n` and `d` share a factor `g`, the point visits only `n/g` places, each `g` times. So `{14/2}` looks exactly like two heptagons, and the distinct corners are a regular `n/g`-gon. The test here checks that for every `n` from 4 to 30: the number of distinct corners is `n/<a class="wiki-term" data-wiki="Greatest_common_divisor" href="https://en.wikipedia.org/wiki/Greatest_common_divisor" target="_blank" rel="noopener">gcd</a>(n, d)` and they are evenly spaced.

Grünbaum argues that `{14/2}` is one polygon, not two heptagons. Slide the even-numbered corners by an angle one way and the odd-numbered ones by the same angle the other way. At the start the pairs coincide; at `t = &pi;/7` the fourteen corners are exactly those of `{14/5}`. Nothing jumps in between, so the overlapping `{14/2}` and the ordinary `{14/5}` are one continuous family of [star polygons](wiki:Star_polygon). The test checks both ends of that slide.

The applet archived for this page is the three-corner case: one dot, six corners. The remarks on the cut-the-knot page about `n` being twice a prime, about odd `n` and about multiples of 4 describe a later applet on that page, with an `n` control and an Auto update box, so they cannot be tried here. The original applet's 400 by 250 canvas also cuts off the top of the triangle; this board is taller so all of it shows.

## The billiard in a triangle

The same cut-the-knot page has an old billiard problem: in an equilateral triangle, shoot a ball from the base at 60&deg;. It comes back to its starting point, and the length of its trip is the same wherever on the base you start. Unfold it: instead of bouncing the ball, reflect the table each time, and the zigzag becomes one straight line across a tiling of triangles. The trip closes when that line meets an image of the starting point, which explains both the closing and the fixed length.

There is one exception. Start exactly in the middle of the base and the ball runs round a plain [equilateral triangle](wiki:Equilateral_triangle), with a trip half as long. The test shoots from 39 points of the base (side 1): every trip closes, with length 3, except the middle one, with length 3/2.

:::tip
Drag the dot slowly from one corner to the other. Watch the six corners meet in pairs exactly at the middle, then separate again on the far side, where the path is the mirror image of the near one.
:::
