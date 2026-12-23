---
game: Move the corners of a triangle and watch the special centres of the four triangles it makes.
howToPlay: Drag A, B or C with a mouse or a finger, or focus one and press the arrow keys. Tick Show calculations to see the two measurements.
---

Pick any triangle and draw its [incenter](wiki:Incenter) `I`. It splits the triangle into three smaller ones, `IBC`, `ICA` and `IAB`. Each of those has its own incenter (`I_A`, `I_B`, `I_C`) and its own [circumcenter](wiki:Circumcenter) (`O_A`, `O_B`, `O_C`). The applet joins each pair with a straight line and prints two numbers. No page for this applet could be found on cut-the-knot.org or in the Wayback Machine, so the claims below are the ones the applet itself displays, checked by the port's test.

## The three circumcenters land on the circumcircle

`O_A` is the circumcenter of `IBC`, so it is the same distance from `B`, `C` and `I`. Now look at the midpoint `M_A` of the arc `BC` of the [circumcircle](wiki:Circumcircle) of `ABC` that does not contain `A`. It lies on the perpendicular bisector of `BC`, and the [incenter&ndash;excenter lemma](wiki:Incenter%E2%80%93excenter_lemma) gives `M_A B = M_A C = M_A I`. So `M_A` is `O_A`, on the circumcircle: `|O O_A| = R`. The applet's first number adds the three gaps: `Dist = |O O_A &minus; R| + |O O_B &minus; R| + |O O_C &minus; R| = 0`. The test checks it on thousands of triangles; the largest relative gap is about `10<sup>-12</sup>`, which is rounding.

## The little triangle in the middle

The three lines `I_A O_A`, `I_B O_B`, `I_C O_C` look as if they meet in one point. For an isosceles triangle they really do: the mirror symmetry swaps two of the lines and keeps the third on the axis, so all three meet there. But for a scalene triangle they generally do *not* meet. The three pairwise intersections form a small triangle, and the applet's second number is its area, by Heron's formula. The test exhibits a scalene triangle where that area is positive, so &ldquo;they always meet&rdquo; is false; the picture is a question, and the answer is no. The exception is symmetry: when two sides of `ABC` are equal, the area is 0.

## Where the two numbers come from

Both are the applet's own measures of &ldquo;how far from zero&rdquo;. `Dist` is the sum of the distances of `O_A`, `O_B`, `O_C` from the circle through `A`, `B`, `C` (each `|pq &minus; R|`), and in exact arithmetic it is always 0. `Area` is [Heron's formula](wiki:Heron%27s_formula) applied to the little triangle formed by the three pairwise intersections of the lines; it is 0 exactly when the three lines meet in one point (a [concurrence](wiki:Concurrency_(geometry))), which symmetry gives for an isosceles triangle but which is not true in general. The browser's rounding noise (about `10<sup>-13</sup>`) only matters when the true value is 0. The [angle bisectors](wiki:Angle_bisector) from `A`, `B`, `C` to `I` are drawn to remind you that `I` is where they meet.

:::tip
Make the triangle very flat and watch the `Area` number grow: the thinner the triangle, the worse the three lines fit together. Then make two sides equal and watch the area shrink back to zero.
:::
