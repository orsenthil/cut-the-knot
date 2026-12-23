---
game: A point jumps half way to A, then half way to B, then half way to C, over and over. Where does it end up?
howToPlay: Tap or click anywhere on the board to start it. Drag A, B or C to move a corner, tick Show hint, or press Reset.
---

Start the walk anywhere: the point keeps jumping half way to A, then B, then C. However far out it starts, it is soon hopping around a tiny triangle. Two questions: why must it settle, and how big is that triangle?

## Halfway, again and again

Call the corners A, B, C and the moving point P. Three jumps give

> `P &rarr; (P + A)/2 &rarr; (P + A + 2B)/4 &rarr; (P + A + 2B + 4C)/8`

so one whole lap (A, then B, then C) is the map `f(P) = (P + A + 2B + 4C)/8`. It divides every distance by 8: any two starting points end a lap eight times closer. By the [fixed point theorem](wiki:Banach_fixed-point_theorem) the walk has exactly one limit cycle, and the start does not matter. Using a random corner each time instead of A, B, C in turn, the same rule draws the [Sierpinski triangle](wiki:Sierpiński_triangle); this A, B, C cycle is one of its periodic orbits.

## The three resting points

The spot just before heading for A is the fixed point of the lap map, so it solves `Q = (Q + A + 2B + 4C)/8`:

> `Q<sub>A</sub> = (A + 2B + 4C)/7, Q<sub>B</sub> = (B + 2C + 4A)/7, Q<sub>C</sub> = (C + 2A + 4B)/7`

This is the triangle-specific sibling of [NGon Iterations](../n-gon-iterations/index.html): the same rule on any N-gon, where the weights become a geometric series. The applet's page writes `f(P) = (P + D)/8` with `D = (A + 2B + 4C)/8` and then concludes `Q = D/7 = (A + 2B + 4C)/7`. Both lines cannot hold: D is `A + 2B + 4C` without the division by 8. The answer for Q is right, and the logic test checks it without trusting either line, by solving the lap map directly.

## One seventh of the area

The three resting points are an [affine](wiki:Affine_transformation) copy of ABC. In [barycentric coordinates](wiki:Barycentric_coordinate_system) they are (1,2,4)/7, (4,1,2)/7 and (2,4,1)/7, and the determinant of that little map is 1/7 &mdash; so the limit triangle has exactly one seventh of ABC's area, as the page claims. The page also finds it with a [cevian](wiki:Cevian): the line from A through Q<sub>A</sub> meets BC at A' = (B + 2C)/3, which divides BC in the ratio 2:1.

## Checked against the page

The logic test checks each claim above on hundreds of random triangles: convergence from random starting points, the three formulas, the area ratio, the 1/8 contraction and the 2:1 cevian. It also compares the applet's bookkeeping point for point with a second transcription of the bytecode: once the trail passes 12 points it is cut back to a few, and the A, B, C rotation goes on. Besides the stray /8 in D, the page's summed series is off: it writes `(1 + 1/2 + ... + 1/2<sup>m-n</sup>)&middot;2<sup>-n</sup>`, but each lap is 1/8 of the one before, so the true sum is `(1/7)(8<sup>-n</sup> - 8<sup>-m</sup>)`. Its conclusion, that the walk is a Cauchy sequence, still holds.

:::tip
Drag A, B or C and watch the short trail settle into a new little triangle. Tick Show hint to see the cevians: each one passes through a resting spot.
:::
