---
game: "This is a picture, not a game: two points slide on two sides of a triangle, and lines drawn parallel to theirs meet the sides again."
howToPlay: "Drag the corners or the two points, or focus one and use the arrow keys. Watch the green line: it never stops being parallel to the base."
---

Two points slide on two sides of a triangle. Draw the same two parallels the applet draws, and the two new points where they land always join up in a line parallel to the base. Drag anything you like: the line turns with the triangle, but never tips away from the base.

## The construction

Let the triangle be ABC, with the base AB at the bottom and C on top. P slides on CA and Q slides on CB. Join P to B, and through P draw the line parallel to AQ; it meets BC at X. Join Q to A, and through Q draw the line parallel to BP; it meets AC at Y. The applet draws the green segment XY. The page's claim is that `XY ∥ AB`. (In the applet each point can slide on the whole line through its side; this port keeps it on the side itself.)

## One scaling at C

Write `P = (1-u)A + uC` and `Q = (1-v)B + vC`, so u is how far P has gone from A towards C. Measure everything from C: with C at the origin, P is `(1-u)·A` and Q is `(1-v)·B`. The line through P parallel to AQ runs in the direction `Q - A = (1-v)B - A`, so `X = (1-u)(1-v)·B`. In the same way `Y = (1-u)(1-v)·A`. Both points sit at the same fraction `k = (1-u)(1-v)` from C, so triangle CXY is triangle CBA scaled about C by k. That is a [homothety](wiki:Homothety), and it sends AB to XY: the two are [parallel](wiki:Parallel_(geometry)), and `|XY| = k·|AB|`. The same argument is the [intercept theorem](wiki:Intercept_theorem) behind [similar triangles](wiki:Similar_triangles).

## The applet's own numbers

The applet starts P at its `CreateMidPoint(0.7)` on CA, which is `0.7A + 0.3C`, and Q at `0.8B + 0.2C`. So u = 0.3, v = 0.2 and `k = 0.7 × 0.8 = 0.56`: the green segment starts at 56% of the base. TriPrelim is the first of two exercises on Bogomolny's *The Star of David* page. The second, TriPrelim2, is the harder droodle: it slides a single point on a side, tracks the triangle's centroid, and has a "Show Cevians" box.

## What the checks found

The logic test tries every u and v in steps of 0.1 on 128 triangles, and on each one it finds XY parallel to AB and `|XY| = (1-u)(1-v)|AB|`, to within a millionth. It also rebuilds the applet's own construction a second way, straight from the bytecode (`GetParallelTo(p, q, r) = p + 100(q - r)`, then a line intersection), and a third way from the homothety above, and all three agree. The page's claim is true. A flat triangle is the one case where the picture disappears: the parallels no longer meet the sides, and the status line asks for a proper triangle.

:::tip
Try sliding P and Q all the way to A and B: the green segment becomes the base itself. Slide P to C instead and it shrinks to a point.
:::
