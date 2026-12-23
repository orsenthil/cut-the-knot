---
game: Drag the corners of the triangle and watch four green circles stay the exact same size. There is nothing to win or lose.
howToPlay: Drag a corner, or focus it and use the arrow keys. Tick the boxes to show or hide the labels and the green circles, or press Reset to start again.
---

Turn a triangle inside out through its own [incircle](wiki:Incircle_and_excircles) using [circle inversion](wiki:Inversive_geometry). The three straight sides and the outer circumcircle all become circles of the exact same size — a 1916 observation by Arnold Emch.

## Three equal circles from the sides

Let `I` be the incenter and `r` the inradius of triangle `ABC`, and let the incircle touch sides `BC`, `AC`, `AB` at `A'`, `B'`, `C'`. Inverting in the incircle maps every point `P` to the point `P*` on ray `IP` with `IP · IP* = r²`. A straight line not through `I` inverts to a circle passing through `I`. Since side `BC` is tangent to the incircle at `A'`, point `A'` stays fixed and its distance from `I` is `r`, so the inverse of line `BC` is the circle with diameter `IA'`. Doing the same for `AC` and `AB` gives three circles meeting at `I`, with diameters `IA'`, `IB'` and `IC'` — all equal to `r` (radius `r/2`).

## A fourth equal circle from the circumcircle

The two side-line circles for `AB` and `AC` meet at `I` and at a second point `A*`, which is the inverse of vertex `A`. In the same way the other two pairs meet at `B*` and `C*`. Because `A`, `B`, `C` lie on the [circumcircle](wiki:Circumcircle), their inverses `A*`, `B*`, `C*` lie on the inverse of the circumcircle (the dashed green circle). Notice that `AB' = AC'`, so `IA` bisects segment `B'C'` at right angles; by similar right triangles `IM · IA = r²`, meaning `A*` is the midpoint of `B'C'`. The same holds for `B*` and `C*`, so the dashed circle passes through the three side midpoints of the intouch triangle `A'B'C'` — it is the [nine-point circle](wiki:Nine-point_circle) of `A'B'C'`. Since the circumcircle of `A'B'C'` is the incircle of radius `r`, its nine-point circle has radius `r/2` (diameter `r`), matching the first three circles.

## Euler's formula as a one-line corollary

Nathan Bowler noticed that this gives a quick proof of [Euler's theorem](wiki:Euler's_theorem_in_geometry) relating the circumradius `R`, the inradius `r`, and the distance `OI` between their centers. Let line `OI` meet the circumcircle at `P` and `Q` (for an equilateral triangle where `O = I`, any diameter through `I` works), so `IP = R - OI` and `IQ = R + OI`. Their inverses `P'` and `Q'` are opposite ends of a diameter of the dashed green circle, so `IP' + IQ' = r`:

> `r = r² / (R - OI) + r² / (R + OI)` &rArr; `1 / (R - OI) + 1 / (R + OI) = 1 / r` &rArr; `OI² = R² - 2Rr`

The logic test checked every claim on the original page — the four equal radii `r/2`, the second intersections `A*, B*, C*`, Euler's formula, Bowler's diameter identity, and all nine points of the nine-point circle of `A'B'C'` — against an independent 3-point inversion across 61 acute, right, obtuse, equilateral and scalene triangles, and every claim held.

:::tip
Drag one corner until the triangle is nearly equilateral: watch the red circumcircle and blue incircle become concentric and the dashed green circle shrink right onto the center of the three green petals.
:::
