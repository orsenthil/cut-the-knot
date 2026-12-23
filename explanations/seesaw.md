---
game: Tilt a bar balanced on top of a half-circle between two upright walls and watch where the crossed lines meet.
howToPlay: Drag O or X with a mouse or a finger, or focus either dot and press the arrow keys. Use the switches below to inspect each property or the hint.
---

Start with a semicircle of center `O` and diameter `AB`. Erect vertical tangents at `A` and `B`, pick any point `X` on the semicircle, and draw the tangent at `X` until it hits the two walls at `E` and `F`. Finally, drop the perpendicular `XY` to `AB` and draw the crossed diagonals `AF` and `BE`. Every property in the applet follows from one simple fact about tangents.

## The hint: equal tangent segments

Two [tangent segments](wiki:Tangent_lines_to_circles) drawn to the same circle from an outside point always have the same length. Point `E` sends tangents to `A` and `X`, and point `F` sends tangents to `B` and `X`, so:

> `AE = EX` &nbsp;and&nbsp; `BF = FX`

Tick **Hint** to see those matching pairs marked on the diagram.

## Concurrency and the midpoint (Statement 2)

Let `G` be the point where the diagonals `AF` and `BE` cross. Because `AE` and `BF` are parallel, triangles `AEG` and `BFG` are [similar](wiki:Similar_triangles), giving `AG / GF = AE / BF = EX / FX`. By the converse of the intercept theorem, `GX` is parallel to `AE`, and therefore perpendicular to `AB` — so `G` must lie on the vertical segment `XY`.

Now compare the similar triangle pairs `AGY ~ AFB` and `EGX ~ EBF`. They give `GY / BF = AY / AB` and `GX / BF = EX / EF = AY / AB`, which forces `GX = GY`: the crossing point `G` is always the exact midpoint of `XY`.

## The angle bisector and the right angle (Statements 1 and 3)

Because the vertical projection of `EF` onto `AB` preserves ratios, `AY / BY = EX / FX = AE / BF`. That makes the right triangles `AYE` and `BYF` similar, so `&ang;AYE = &ang;BYF`. Their complements at `Y` must also match, giving `&ang;EYX = &ang;FYX`: the drop `XY` is the [angle bisector](wiki:Angle_bisector) of `&ang;EYF` (**Statement 1**).

Meanwhile, congruent right triangles `OAE` and `OXE` show that `OE` bisects `&ang;AOX`, and `OF` bisects `&ang;BOX`. Since `&ang;AOX + &ang;BOX = 180&deg;`, half their sum is `&ang;EOF = 90&deg;`, so `OE &perp; OF` (**Statement 3**).

## Harmonic and geometric means

Writing `a = AE` and `b = BF`, we have `EF = a + b` and `GY = b &middot; (a / (a + b))`. Doubling `GY` gives the full drop `XY` as the [harmonic mean](wiki:Harmonic_mean) of the two wall heights:

> `XY = 2ab / (a + b)`

And because `&ang;EOF = 90&deg;`, the right triangles `AEO` and `BOF` are similar, so `a / R = R / b`. The radius `OA = OB = R` is the [geometric mean](wiki:Geometric_mean) of `a` and `b`: `R = &radic;(ab)`.

:::tip
Slide `X` toward the left wall until `AE` shrinks toward zero and `BF` shoots upward: `G` stays pinned to the exact midpoint of `XY`, and `OE` and `OF` stay locked at 90&deg;.
:::
