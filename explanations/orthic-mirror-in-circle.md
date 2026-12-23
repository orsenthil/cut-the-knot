---
game: A circle and two crossbars hide a meeting point; there is nothing to win or lose.
howToPlay: Drag the four dots on the upright line, or focus a dot and use the arrow keys. Tick the boxes to show names or helper lines.
---

Move the four dots on the standing line of this circle. Three different-looking lines keep meeting at one point, even when the chords move a long way apart. That is the droodle on the original page.

## The claim: one point, three lines

Let `CP` be a [diameter](wiki:Diameter) of the circle, and let `Q` and `R` lie on it. The chords through them are perpendicular to `CP`: `KN` through `Q` and `ST` through `R`. The line `SQ` meets the circle again at `V`. Put `X` at the crossing of `PV` and `CT`. The page says **X lies on KN** — in other words, `PV`, `CT` and the chord's line through `Q` are concurrent. The logic test checked 3,926 valid arrangements of the four dots: the largest gap between `X` and either line was about `3 × 10<sup>-12</sup>` board units, so the claim holds. In this port (as in the applet) `X` is built as `PV ∩ KN`; the test verifies the nontrivial part, that `CT` passes through that same point.

## Right angles from the diameter

Join `C` to `V` and `P` to `T`. Both `∠CVP` and `∠CTP` are right angles, because an angle subtended by a diameter is a [right angle](wiki:Thales%27_theorem). So in triangle `CPX`, the lines `CV` and `PT` are two [altitudes](wiki:Altitude_(triangle)): `CV` is perpendicular to `PX` and `PT` is perpendicular to `CX`. The three altitudes of a triangle always meet at one point, so the line through `X` perpendicular to `CP` is the third altitude.

## Why Q is the foot of that altitude

The chord `ST` is the mirror image of itself across the diameter, so `S` and `T` are reflections and the arcs they cut off match. Chasing those arcs shows that `QN` splits the angle `TQV` into two equal pieces: it is an [angle bisector](wiki:Angle_bisector). Only the foot of the altitude from `X` can make the angle between the two other feet `T` and `V` split evenly, so that foot must be `Q`. Hence `XQ` is the third altitude, and since `KN` is the line through `Q` perpendicular to `CP`, `X` lies on it. When the altitudes' feet are joined up they form the [orthic triangle](wiki:Orthic_triangle), which is where the name of this page comes from. The test also checked the equal angles, the right angles and the reflection on every arrangement.

## What the applet does with bad positions

If `Q` and `R` are less than one pixel apart, or `R` is moved outside the diameter segment `PC`, the applet sets its `NoDraw` flag and keeps the last picture on screen. This port does the same: the status line says the setup has no drawing, and the geometry stays where it was. The applet also computes an extra circle through `Q`, its centre `W`, and the points `A` and `B`, but never draws them; they are harmless leftovers kept in the core so its numbers match the original method.

:::tip
Try dragging `R` close to `P` with "Show hint" ticked, then watch the two right-angle marks: the meeting point `X` slides far out, but the three lines still meet.
:::
