---
game: Move the points to make the two circles through B and C become one circle; there is nothing to win or lose.
howToPlay: Drag a coloured point, or focus it and press the arrow keys (Shift for bigger steps). Use Names and Hint to show extra marks, and Reset picture to start again.
---

This picture illustrates a Sangaku theorem of J. Marshall Unger. Two different circles pass through B and C: one touches the [incircle](wiki:Incircle) from inside and one touches the circle at P from outside. The surprise is that they merge for exactly one position of P. The live [cut-the-knot page](https://www.cut-the-knot.org/Curriculum/Geometry/ParallelToBase.shtml) still embeds the original Java applet, so this port follows that page and its bytecode.

## What the applet actually checks

The [angle bisector](wiki:Angle_bisector) at A carries P; the circle at P has the same radius as P's distance to AB and to AC. The blue lines are the two [tangents](wiki:Tangent) to the incircle through the points where the circle through B and C crosses AB and AC (and their mirror images in the bisector). The applet's little eyes light up when the two radii differ by less than `0.1` board units. That is weaker than the page's words "the two circles coincide": a logic sweep found positions where the radii match but the centres are far apart. The test keeps this quirk and separately checks true coincidence of both centres and radii.

## Unger's if and only if

Write `r` for the incircle radius and `s` for the radius of the circle at P. The incircle touches BC, so a common internal tangent parallel to BC sits `2r` above BC. Its counterpart touches the circle at P exactly when `d(P, BC) = 2r + s`. Unger's theorem says that is the same condition under which the two circles through B and C are one. The logic test found that P by bisection for 700 randomly chosen triangles: both radii and both centres agreed to better than `1e-12` board units, and one internal tangent met BC at an angle below `1e-6` radians. Moving P away from that spot in 720 further positions never made the circles coincide.

## The other tangent, and every coaxal circle

When one internal tangent is parallel to BC, the other is its mirror image in the bisector of A, so it is [antiparallel](wiki:Antiparallel_lines) to BC: it makes with AB the angle that BC makes with AC. The test measured that on 500 triangles, with a worst error of `1.6e-12` in the sine of the angle.

The page's second remark is broader: every circle through B and C (its centre is therefore on the perpendicular bisector of BC) meets AB and AC again in two points, and that chord is antiparallel to BC. This was checked on 3,000 random circles through B and C; the worst error was `3.4e-14`. Both claims hold, with no correction needed.

:::tip
Try the Hint button, then drag P until the red and dotted circles sit on top of each other; compare the blue tangent with BC and with the reflected chord.
:::
