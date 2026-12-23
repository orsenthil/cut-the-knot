---
game: Watch a point walk towards the corners A, B and C in turn, and see whether its path closes into a triangle with three equal sides; there is nothing to win.
howToPlay: Tap or click in the picture to start a walk, or Tab to the dashed ring and use the arrow keys. Drag a corner to change the triangle, then start a new walk.
---

A [sangaku](wiki:Sangaku) problem by the Japanese mathematician Tumugu Sakuma (1819&ndash;1896) concerns an [equilateral triangle](wiki:Equilateral_triangle) whose side lines pass through the corners of another triangle. Bogomolny's applet does not solve it with ruler and compass. It walks until such a triangle appears.

## The walk

Start at `p0` and head for A, B, C, A, B, C and so on. The first two steps go part of the way:

> `p1 = p0 + (A &minus; p0) &middot; Rn / (Rn + Rd)`
> `p2 = p1 + (B &minus; p1) &middot; Rn / (Rn + Rd)`

Every later step heads for the next corner `v`, and its length is the average of the two steps before it (it may stop short of the corner or go past it):

> `p(n+1) = p(n) + (v &minus; p(n)) / |v &minus; p(n)| &middot; (L(n) + L(n&minus;1)) / 2`

Here `L(n)` is the length of the step that ended at `p(n)`. The thin grey lines join each point to the corner it was walking towards.

## Why the sides come out equal

If the walk settles down to a triangle with sides `a`, `b`, `c`, the averaging rule says `a = (b + c) / 2`, `b = (c + a) / 2` and `c = (a + b) / 2`. These [linear equations](wiki:System_of_linear_equations) have only the solutions `a = b = c`.

More is true. The lengths forget the corners altogether: the number `(L(n&minus;1) + 2 L(n)) / 3` is the same after every step, and each difference between neighbouring lengths is minus half the one before. So the step lengths always have a [limit](wiki:Limit_of_a_sequence), `(L1 + 2 L2) / 3`, fixed by the first two steps. What is not automatic is that the *points* settle into three places.

## How big can the triangle be?

Many equilateral triangles have their side lines through A, B and C: turn them and their size changes. The largest has twice the side of [Napoleon's outer triangle](wiki:Napoleon%27s_theorem), which is `(2 / &radic;3) &middot; &radic;((a&sup2; + b&sup2; + c&sup2;) / 2 + 2&radic;3 &middot; area)` for a triangle ABC with sides a, b, c. The readout under the picture compares it with the length the steps are heading for. If the steps are longer, the walk cannot close into a triangle, whatever shape ABC has.

## When it does not work

Bogomolny's page says the method works for triangles that are not isosceles, but that with an obtuse angle the walk may end in a self-crossing hexagon with six equal sides, like an arrow tip. Both happen. In the opening triangle with `Rn : Rd = 1 : 1`, we tried every pixel that starts a walk, and all of them closed into a triangle.

An obtuse angle is not the whole story, though. Some long thin acute triangles also lead to the hexagon. And some walks, even in a nearly equilateral triangle that is small beside the steps, were still doing neither after thousands of steps. Many obtuse triangles, on the other hand, close into a triangle quite happily.

The page here follows the applet: after 30 steps it rubs out the old part of the walk, and changing a corner, Rn or Rd erases it. Pause, One step, Reset, the readout and the keyboard ring are additions, and the applet's random flicker of the finished path is left out. A very small Rn against a large Rd gives tiny steps, so be patient.

:::tip
Try this: drag corner C to the right, near the line from A to B, so the angle at C is very wide. Then start walks in different places. Which give a triangle, and which give the arrow tip?
:::
