---
game: Drag the corners of a slanted four-sided shape and watch copy after copy appear; there is nothing to win or lose.
howToPlay: Drag a blue point, or focus it and press the arrow keys (Shift for bigger steps). Change Iterations to add copies, tick Show paths to see their tracks, and press Reset to start again.
---

The surprise is that a repeated rule can keep a whole family of shapes in a small, tidy set of curves. The live [cut-the-knot page](https://www.cut-the-knot.org/Curriculum/Geometry/ParallelogramIterations.shtml) still embeds the original Java applet under a "requires Java VM" notice. Its explanation prints radicals such as &radic;7; a plain-text copy of the page can lose them, so the exact values are written out here and checked by the logic test.

## One step of the rule

Starting from a [parallelogram](wiki:Parallelogram) A, B, C, D, the applet makes

> `A' = (A + B)/2`
> `D' = (A + D)/2`
> `B' = A' + C - A`
> `C' = D' + C - A`

Then it repeats on A'B'C'D', the newest copy. Write the two side vectors as `u = B - A` and `v = D - A`. One step sends them to `u' = u + v` and `v' = (v - u)/2`. The bytecode does exactly this, using `(A+B)/2`, `(A+D)/2` and `B + D - A`, and keeps the copy count between 0 and 200. A second transcription of its `Compute()` and `Iterate()` matched the port on a lattice sweep and on 1,500 random shapes at every sampled count, including 0 and 200.

## Why the corners stay on three curves

The side-vector rule is a single [affine transformation](wiki:Affine_transformation) whose matrix has eigenvalues `(3 &plusmn; i&radic;7)/4`. Both have size 1, so repeated steps act like a [rotation](wiki:Rotation) around one fixed point when viewed in a stretched coordinate system. A and its copies run round one curve, B and its copies round a second, and C and D share a third: [ellipses](wiki:Ellipse) with the same centre and the same axes.

For the special shape with `AD = AB/&radic;2` and angle `DAB = &pi; - arctan(&radic;7)`, the stretching disappears: the map is a true rotation by `arctan(&radic;7/3)` about the midpoint of CD. Each copy is then congruent to the last, and the three ellipses become three concentric circles. The test checked this on all 201 copies and checked that a generic shape has a positive quadratic form `H` with `Q<sup>T</sup>HQ = H`, which is the same ellipse for every corner.

## Faithful details and what was tested

Only A, B and D are draggable; C is always `B + D - A`. The applet names A', B', C', D' only when exactly one copy exists, and this port keeps that little quirk. There is no winning move, so the status line marks the picture as explored once you change it. The Reset button puts the corners back while keeping your chosen count and view; Show paths is an addition to the applet, which draws only the copies, so that the three ellipses can be seen directly. The test also verified the page's affine claim directly: carrying the special shape through any nonsingular affine map carries each of its copies to the matching copy of the transformed shape. That is why the circles become ellipses rather than something unrelated.

:::tip
Try ticking Show paths, then drag B until AB is about 1.4 times AD and the angle at A is around 111&deg;: the dashed ellipses will open out into three circles and the highlighted copy will just turn.
:::
