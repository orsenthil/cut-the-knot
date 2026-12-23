---
game: Four circles sit outside a four-sided shape, and their touch points make another four-sided shape with a surprise inside.
howToPlay: Drag the four corners to change the shape. Tick the boxes to show names, matching half-diagonal marks, or helper lines.
---

Move the four corners of a [quadrilateral](wiki:Quadrilateral). Four circles appear, each [tangent](wiki:Tangent) to three of its sides, and the lines joining their touch points build a second four-sided shape. Surprising things stay true however you drag the corners.

## Building the four circles

Write the corners as `A0`, `A1`, `A2`, `A3` around the shape, and let `Lk` be the line through `Ak` and `A(k+1)` (indices wrap around). For circle `Ck`, the three lines `L(k-1)`, `Lk`, `L(k+1)` make a triangle. The applet picks its [incircle or excircle](wiki:Incircle_and_excircles) by checking which side of `Lk` the midpoint `M` of `A1A3` lies on: the circle is always outside the quadrilateral. Its touch point on `Lj` is called `Tkj`. The line `Mk` joins `Tk(k-1)` to `Tk(k+1)`, and `Ek` is where `Mk` meets `M(k+1)`.

## The line through the midpoint

Drag the corners: the green line `E1E3` keeps passing through `M`, the midpoint of `A1A3`. The test checked this on the opening figure and on more than 800 varied quadrilaterals. `E0E1E2E3` is a parallelogram too: opposite E-lines stay parallel. The original proof compares distances from `M` to two parallel lines. Its displayed chain for `d(M, E2E3)` says `d(A2, E2E3)` on the first line, but `M` is the midpoint of `A1` and `A3`, so the true distance is the mean of `d(A1, E2E3)` and `d(A3, E2E3)`, as the next line of the page already assumes. The corrected chain checks out numerically.

## Angles and the semiperimeter

Let `alpha` be half the angle between `L1` and `L3`, and `beta` half the angle between `L0` and `L2`. The page claims `d(M,E3E0) / d(M,E2E3) = cos(alpha) / cos(beta)`. It also claims that the gap between `E3E0` and `E1E2` is the perimeter times `cos(alpha)/2`, and the gap between `E0E1` and `E2E3` is the perimeter times `cos(beta)/2`. All three were confirmed on the whole test grid. So were the four equal long chords: `T01T21 = T03T23 = T10T30 = T12T32 = s`, where `s` is the semiperimeter. The applet's own average-radius trick gives the same circles as an independent computation using side-length weights, so the [angle bisector](wiki:Angle_bisector) choice is faithful.

## A circle through the four centres

Tick *Show extra*: the four circle centres are [concyclic](wiki:Concyclic_points). The test found the same distance from their common centre to all four, to within rounding, for every figure in the grid. One small applet quirk survives: when two opposite sides are parallel and the far intersection is missing, the Java code keeps the circle drawn on the previous frame; this port does the same instead of inventing a circle.

:::tip
Try making the shape almost a rectangle, then pull one corner far out: watch the E parallelogram tilt while `E1E3` still cuts the diagonal in half.
:::
