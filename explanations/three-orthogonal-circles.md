---
game: Slide the green dot along its line until the two matching dots meet and the shape closes up. There is nothing to win or lose.
howToPlay: Drag the green dot or any blue corner, or focus a dot and use the arrow keys. Use the slider to change the turn angle and the choices below to switch lines or show labels.
---

Problem 1 of the 1937 Moscow State University Olympiad asks for three pairwise [orthogonal circles](wiki:Orthogonal_circles), each passing through two of three given points `A`, `B`, `C`. Rewriting the condition in terms of the three centers turns the problem into a three-step rotation map around the triangle.

## From circles to right angles

Two circles meet at the same angle as their radii at the intersection point. A circle through `B` and `C` has its center `A'` on the [perpendicular bisector](wiki:Perpendicular_bisector) `L_A` of `BC`, and similarly `B'` lies on `L_B` and `C'` on `L_C`. Requiring the circles to be orthogonal means `A'B &perp; C'B`, `A'C &perp; B'C` and `B'A &perp; C'A`.

Let the isosceles triangles `CA'B`, `AB'C` and `BC'A` have signed base angles `&alpha;`, `&beta;` and `&gamma;` (negative when the center falls inside `ABC`). Then `&beta; + A + &gamma; = 90&deg;`, `&gamma; + B + &alpha; = 90&deg;` and `&alpha; + C + &beta; = 90&deg;`. Adding all three with `A + B + C = 180&deg;` gives `&alpha; + &beta; + &gamma; = 45&deg;`, hence `&alpha; = A &minus; 45&deg;` and

> `&ang;CA'B = 180&deg; &minus; 2&alpha; = 270&deg; &minus; 2A`.

A second solution replaces `+90&deg;` by `&minus;90&deg;`, giving `&ang;CA'B = 2A &minus; 90&deg;`; the two centers on `L_A` subtend a right angle at `B` and `C`. The logic test checked both formulas across acute and obtuse triangles: both hold to rounding error, except when an angle of `ABC` is `45&deg;` or `135&deg;` and one center moves to infinity.

## When is the round trip an involution?

Start at any point `A'` on `L_A`. Rotate `BA'` by `&phi;` around `B` to hit `L_C` at `C'`, rotate `AC'` by `&phi;` around `A` to hit `L_B` at `B'`, and rotate `CB'` by `&phi;` around `C` to land at `A'' = f(A')` on `L_A`. Repeating the three steps from `A''` gives `A''' = f(f(A'))`.

The original page claims that `f` is an [involution](wiki:Involution_(mathematics)) (`A''' = A'`) for all five choices of lines and every angle `&phi;`. Testing this directly shows that the claim is too broad:

- **Perpendicular bisectors:** `f(f(A')) = A'` holds for every angle `&phi;` and every triangle.
- **Angle bisectors and altitudes:** `f` is an involution only at `&phi; = 90&deg;` (and trivially `180&deg;`). At other angles `A'''` drifts away from `A'`.
- **Medians and symmedians:** `f` is not an involution in general, not even at `&phi; = 90&deg;`. On a skewed triangle at `90&deg;`, `A'''` misses `A'` by more than ten pixels. On the applet's nearly equilateral starting triangle the miss is under one pixel, which hid it by eye.

## Perspective triangles

When the lines `L_A`, `L_B`, `L_C` pass through the vertices `A`, `B`, `C` (angle bisectors, medians, symmedians or altitudes), the triangles `ABC` and `A'B'C'` are automatically [perspective](wiki:Perspective_(geometry)), and their center of perspective is the fixed concurrency point of the three lines (incenter, centroid, symmedian point or orthocenter), independent of `&phi;`.

For perpendicular bisectors, the lines do not pass through the vertices, yet whenever `A' = A''` the triangles `ABC` and `A'B'C'` are still perspective, and their center of perspective moves along a curve as `&phi;` changes. Tick *extra* once `A'` snaps onto `A''` to draw the dashed lines `AA'`, `BB'` and `CC'` meeting at that point.

:::tip
Switch to *medians*, drag corner `A` toward the top-left so the triangle is lopsided, and watch the small red dot `A'''` separate from the green handle `A'` even at `90&deg;`.
:::
