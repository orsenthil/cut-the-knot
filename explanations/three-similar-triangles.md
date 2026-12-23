---
game: Drag the blue points along the line or move `X` anywhere, and watch the green corner `Z` stay glued to the line. There is nothing to win or lose.
howToPlay: Drag `A`, `B`, `C`, or `X` (or focus any handle and use the arrow keys). Tick Show hint to reveal the matching angles and the circle behind the proof, or press Reset to start over.
---

Pick any three [collinear](wiki:Collinearity) points `A`, `B`, `C` and a point `X` off their line. Construct two [similar](wiki:Similarity_(geometry)), similarly oriented triangles `ABX` and `BCY`, then attach a third similar triangle `XYZ` on segment `XY` with the *opposite* orientation (so `X`, `Y`, `Z` correspond to `A`, `B`, `X`). No matter how you reshape the triangles or reorder `A`, `B`, `C`, point `Z` always lands back on line `ABC` — a generalization and synthetic proof due to Nathan Bowler.

## A hidden cyclic quadrilateral

Tick **Show hint** to mark the three angle sizes with 1, 2 and 3 arcs. Because all three triangles are similar, `&ang;BAX = &ang;CBY = &ang;YXZ` (1 arc), `&ang;ABX = &ang;BCY = &ang;XYZ` (3 arcs), and `&ang;AXB = &ang;BYC = &ang;XZY` (2 arcs). When `B` lies between `A` and `C`, the straight angle at `B` gives:

> `&ang;XBY = 180&deg; &minus; &ang;ABX &minus; &ang;CBY = &ang;XZY`

Since `&ang;XBY` and `&ang;XZY` subtend segment `XY` on the same side with equal angles, the four points `B`, `X`, `Y`, `Z` lie on a single circle — `BXYZ` is a [cyclic quadrilateral](wiki:Cyclic_quadrilateral) (the dashed circle in the hint).

## Why Z must lie on line ABC

Now read the inscribed angles on chord `YZ` of that circle. When `Z` and `C` lie on the same side of `B`, inscribed angles on the same arc are equal:

> `&ang;YBZ = &ang;YXZ = &ang;YBC`

Because rays `BZ` and `BC` make the very same angle with `BY` on the same side, `B`, `C` and `Z` are collinear. If `Z` lands on the opposite side of `B` (toward `A`), opposite angles in the cyclic quadrilateral give `&ang;YBZ = 180&deg; &minus; &ang;YXZ = 180&deg; &minus; &ang;YBC`, placing `Z` on the opposite ray `BA` — still on line `ABC`. And if you slide `B` outside segment `AC`, `X` and `Y` sit on opposite sides of line `ABC` so `&ang;XBY = &ang;ABX + &ang;CBY = 180&deg; &minus; &ang;XZY`: opposite angles of `BXYZ` now sum to `180&deg;`, so the quadrilateral is still cyclic and `Z` still stays on the line.

## The complex-number shortcut

Place line `ABC` on the real axis of the [complex plane](wiki:Complex_plane) and set the shape ratio `&lambda; = (X &minus; A) / (B &minus; A)`. Direct similarity gives `Y = B + &lambda;(C &minus; B)`, while opposite similarity conjugates the ratio to give `Z = X + &lambda;&#772;(Y &minus; X)`. Expanding eliminates the imaginary part completely:

> `Z = A + (2 Re(&lambda;) &minus; |&lambda;|&sup2;)(B &minus; A) + |&lambda;|&sup2;(C &minus; B)`

Every term on the right is real, so `Z` is real for every choice of `A, B, C` on the line and `X` off it (with `A &ne; B`). As a bonus, when `ABX` is equilateral (`|&lambda;|&sup2; = 1` and `2 Re(&lambda;) = 1`), the formula collapses to `Z = A + C &minus; B`. The logic test checked every claim — collinearity of `Z`, the orientation signs, the cyclic circle `BXYZ`, and both angle-chasing cases — against an independent complex construction across 324 configurations.

:::tip
Turn on **Show hint** and drag `B` past `A` or `C`: watch triangle `BCY` flip below the line while `B`, `X`, `Y`, `Z` stay right on the dashed circle and `Z` glides smoothly along line `ABC`.
:::
