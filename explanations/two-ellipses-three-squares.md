---
game: Explore two matching ellipses and three blocks standing on their bottom line. There is nothing to win or lose.
howToPlay: Drag point B up or down, or focus it and use the arrow keys, to stretch the picture. Press Squares or Circles to jump to the two special positions, or Reset to start again.
---

This is a Japanese temple-geometry problem (a [sangaku](wiki:Sangaku)). Two congruent [ellipses](wiki:Ellipse) touch each other along the line through their centres. Their short axes lie on that line, so the point where they touch is the end of each short axis. The line `l` along the bottom is tangent to both ellipses. Two squares stand on `l` sharing a side, and a third square sits centred on top of them, with a corner on each ellipse. In the problem's letters the ellipses have semi-major axis `a` (vertical) and semi-minor axis `b` (horizontal), and the squares have side `t`. The claim is:

> `a = 2b` &nbsp; and &nbsp; `t = a/5`

## Squeeze the figure into circles

Shorten every vertical length by the factor `b/a`, leaving horizontal lengths alone. This [affine squeeze](wiki:Affine_transformation) turns each ellipse into a circle of radius `b`, and each square of side `t` into a rectangle of width `t` and height `t' = tb/a`. Corners that were on ellipses are now on circles. Dragging point B on this page squeezes and stretches the starting picture in exactly this vertical way: at `m = 1/2` the ellipses have become circles and the dashed proof segments appear.

In the squeezed picture, with the corners in the positions drawn, the horizontal and vertical distances from a corner to its circle's centre are

> `q = b - t'`, &nbsp; `p = b - 2t'`, &nbsp; `u = b - t`, &nbsp; `v = b - t/2`

The lower outer corner uses `u` and `q`; the upper corner uses `v` and `p`.

## Two circle equations

Each corner is at distance `b` from its centre, so by the [Pythagorean theorem](wiki:Pythagorean_theorem)

> `b&sup2; = q&sup2; + u&sup2; = (b - t')&sup2; + (b - t)&sup2;`
> `b&sup2; = v&sup2; + p&sup2; = (b - t/2)&sup2; + (b - 2t')&sup2;`

Rearranging the first equation gives `(b - (1 + b/a)t)&sup2; = (t&radic;(2b/a))&sup2;`. Rearranging the second gives `(b - (1/2 + 2b/a)t)&sup2; = (t&radic;(2b/a))&sup2;`. Taking square roots therefore gives

> `t&radic;(2b/a) = b - (1 + b/a)t` &nbsp; and &nbsp; `t&radic;(2b/a) = b - (1/2 + 2b/a)t`

only when the two right-hand sides are positive. That sign is part of the pictured positions; without it, a square root can be taken with the wrong sign.

## Comparing the equations

The left-hand sides are equal, so the right-hand sides are equal too. Cancelling `t` (which is positive) leaves `1 + b/a = 1/2 + 2b/a`, that is, `b/a = 1/2` and `a = 2b`. Now `&radic;(2b/a) = 1`, so the first root equation becomes `t = b - 3t/2`. Hence `b = 5t/2 = a/2`, and `t = a/5`, as claimed.

## Why the signs matter, and what B shows

The squared circle equations on their own have three other positive solutions besides `a = 2b, t = a/5`; for example `t = 2b` with `a = 2b` satisfies both squared equations. In each extra solution at least one of `q, p, u, v` is not positive, so a corner is not in the quadrant shown in the picture, and at least one square-root equation above fails. So `a = 2b` and `t = a/5` hold for the pictured arrangement, with those positive distances. On this page, dragging B keeps every marked corner on its ellipse at every height: the horizontal offsets are `3/5` and `4/5` of the short semi-axis, the vertical offsets are the other way round, and `(3/5)&sup2; + (4/5)&sup2; = 1`. At `m = 1` the blocks really are squares; at `m = 1/2` the ellipses really are circles.

:::tip
Press *Circles*, then drag B slowly upward: the circles stretch back into ellipses, the blocks grow taller, and the corners stay on the curves the whole way. Press *Squares* when the blocks line up as squares again.
:::
