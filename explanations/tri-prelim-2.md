---
whatItShows: "A triangle, a red point P on one side and a green point M that starts in the middle, joined by a ring of lines drawn only alongside the triangle's sides or the lines from M to its corners."
howToPlay: Drag P, drag M once Show cevians is on, or drag a corner; the arrow keys move whichever point is focused.
---

This is a droodle: a picture with no words whose point you are meant to spot. Drag P, drag M, drag a corner, and watch the side drawn last.

## The point M and the medians

At the start M is the [centroid](wiki:Centroid), the average of the three corners: `M = (A + B + C) / 3`. The line from a corner through the centroid meets the opposite side exactly at its midpoint, and the centroid divides that [median](wiki:Median_(geometry)) in the ratio 2 : 1 &mdash; the check measures 2.000 on many random triangles. Press *Show cevians*: the lines through M are drawn, and with M at the centroid they are the three medians. M can then be dragged anywhere, and the three lines still meet at M: that is [Ceva's theorem](wiki:Ceva%27s_theorem), and the check multiplies the three side ratios to 1.

## Only parallels and intersections

Every new point is where two lines meet: one line is a side of the triangle, the other goes through an old point parallel to a side or a median. Nothing ever measures a length or an angle. So the whole figure is an [affine construction](wiki:Affine_transformation): any triangle is an affine image of any other, the picture is carried along by the same map, and one computation on one triangle settles them all.

## Why the last side is parallel to AB

Write P's place on AC as `P = t·A + (1-t)·C`, so `t = 0.7` at the start (the applet's `m_T`). When M is the centroid, the two ends of the last side land at the same height above AB, on CA and CB, namely `(5 + t) / 8` of the height of C &mdash; at `t = 0.7` that is `0.7125`. Equal heights on the two sides mean the segment joining them is parallel to AB, the same reason a midline is parallel to the third side. The logic test checks this formula to 1e-9 over hundreds of random positions, and checks that the closing side stays parallel to AB even when M is dragged off the centroid.

## The iteration

The cut-the-knot page calls this the second, harder exercise and makes it a droodle: *What is it?* The answer the picture gives is the identity above &mdash; the last side is parallel to the base. The page adds that the two exercises together prove that, *in the presence of convergence, the limit triangles are always equal*. That is a statement about repeating the parallel walk until it settles; this page shows one round of it, and the check verifies the step identities, but the convergence claim itself is not proved here.

:::tip
Drag M exactly onto a corner: a few of the drawn lines become parallel and vanish. Drag it back and they return.
:::
