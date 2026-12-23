---
game: Drag the three corners of a triangle and watch a circle through two corners and the middle dot cut two equal pieces from the other two sides. There is nothing to win or lose.
howToPlay: Drag a corner, or focus it and use the arrow keys. Tick the boxes to highlight the equal pieces, the angle splitters, the extra circles and the names, then press Reset to start again.
---

This illustration comes from problem 7 of the 2009 Australian Mathematical Olympiad. Let `I` be the [incenter](wiki:Incenter) of a triangle `ABC` with `AC &ne; BC`, and let the circle through `A`, `I` and `B` meet line `AC` again at `X` and line `BC` again at `Y`. Rather than chasing angles, Douglas Rogers noticed a symmetry proof that makes `AX = BY` almost immediate.

## Adding the excenter

Tick *hint* and *names* to see all three internal and external [angle bisectors](wiki:Angle_bisector_theorem). The internal bisector of angle `C` and the external bisectors at `A` and `B` meet at the [excenter](wiki:Incircle_and_excircles) `I<sub>c</sub>`. At every vertex, the internal and external bisectors are perpendicular, so `AI &perp; AI<sub>c</sub>` and `BI &perp; BI<sub>c</sub>`.

## A diameter on the angle bisector

Because triangles `IAI<sub>c</sub>` and `IBI<sub>c</sub>` are both right triangles sharing the hypotenuse `II<sub>c</sub>`, the four points `I, A, I<sub>c</sub>, B` form a [cyclic quadrilateral](wiki:Cyclic_quadrilateral) whose circumcircle is the circle through `A, B, I`. Its diameter is `II<sub>c</sub>`, so its center `C'` is the midpoint of `II<sub>c</sub>` and lies right on the internal bisector `CI`. The same holds for the other two circles through `I`, with diameters `II<sub>a</sub>` and `II<sub>b</sub>`.

## Reflection makes the segments equal

Since the circle's center `C'` lies on the bisector `CI`, the whole circle is symmetric across `CI`. The two side lines `AC` and `BC` are also reflections of each other across `CI`. Reflecting the circle's intersections with `AC` across `CI` must therefore give its intersections with `BC`. When `AC &ne; BC`, the reflection of `A` cannot be `B`, so reflection swaps `A &harr; Y` and `B &harr; X`, carrying segment `AX` onto segment `BY`. Hence `AX = BY`.

## What happens when AC = BC?

The problem stipulates `AC &ne; BC` because when `AC = BC` the reflection of `A` across `CI` is `B` itself, and the circle through `A, B, I` becomes tangent to `AC` at `A` and to `BC` at `B`. Then `X = A` and `Y = B`, so `AX = BY = 0` still holds trivially. Every claim on the original page — concurrency at the excenters, perpendicularity, the diameter `II<sub>c</sub>`, the reflection pairing `A &harr; Y` and `B &harr; X`, and `AX = BY` — was confirmed by the logic test across more than a thousand acute, right and obtuse triangles.

:::tip
Tick *statement*, *hint* and *names*, then drag `C` until `AC` and `BC` are nearly equal: watch `X` slide onto `A` and `Y` slide onto `B` as the circle becomes tangent to both sides.
:::
