---
game: Drag the corners to change the polygon; each step moves every corner to the average of several of its neighbours.
howToPlay: Drag a corner with a mouse or finger, or focus one and use the arrow keys. Change the three numbers, then press Check the theorem to see what happens.
---

There is a polygon whose opposite sides are parallel and equal. Start with any polygon and replace corners by averages of their neighbours, and you can make one. But is that only possible with one particular group size? The logic test checked every setting the applet offers.

## Averaging neighbouring corners

Number the corners `P0` to `P(N-1)`, wrapping around. With a group of `K` neighbours, corner `i` becomes `Q[i] = (P[i] + P[i+1] + ... + P[i+K-1]) / K`. This is a [barycenter](wiki:Centroid), or centre of mass, of `K` consecutive corners. The new sides have a short formula, because almost all the terms cancel:

> `Q[i+1] - Q[i] = (P[i+K] - P[i]) / K`.

So a whole round of averaging needs only one subtraction per side. The test checks this identity for every `N` from 3 to 20 and every `K` from 2 to 20.

## What a paragon needs

A paragon is a polygon with an even number of sides whose opposite sides are parallel and equal, like a [parallelogram](wiki:Parallelogram) with more sides. If `S[i]` is the side from corner `i` to corner `i+1`, the condition is `S[i+N/2] = -S[i]`. Averaging over half the corners works: with `N = 2n` and `K = n`, the formula above gives the opposite side as `(P[i] - P[i+n])/n`, exactly the negative of the first. The test confirms this for every even `N` and every group size divisible by `n`, starting with `K = n`.

## The answer to the page's question

Yes, another group size can work. If `K` is an odd multiple of `n`, such as `K = 3n`, you get a paragon in one round too: the group wraps around an extra time and scales a paragon by a constant. For `n = 3`, `K = 9` works with six corners. If `K` is a multiple of `N = 2n`, every group contains whole laps, so every corner becomes the same centre of mass: a flat, degenerate paragon. For all other `K`, no finite number of rounds gives exactly a paragon, though the sides get closer each time.

## Why it never quite arrives

Averaging shrinks every wiggle of a polygon by a factor smaller than 1, unless the wiggle has a whole number of laps in the group. The parts that stop a paragon shrink but never vanish in exact arithmetic; in a computer they can eventually round to zero. This is ordinary [convergence](wiki:Limit_(mathematics)), not a fixed number of rounds. The applet's Help checkbox drew lines toward the sum of the vertices, which is usually off the canvas; here the button shows the centre and draws to it instead. An odd `N` has no opposite side, so the paragon test does not apply, but the averaging still runs.

:::tip
Try six corners with 9 neighbours and one round, then press Check the theorem. Now use 8 neighbours and raise Rounds to 20: watch the shape settle down without ever matching.
:::
