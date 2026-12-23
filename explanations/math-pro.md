---
game: Move the corners of a triangle and a point P, and watch three lines drawn from the dots where a circle touches the sides.
howToPlay: Drag A, B, C or P with a mouse or finger, or focus a point and use the arrow keys. Press Check the lines to see what stayed true.
---

Something unlikely-looking happens here: wherever you put P, three lines drawn from three different sides of a triangle agree on a single meeting point. The applet was meant to suggest that fact, not to prove it. Its original page is still online, but the Java applet has been replaced by a GeoGebra panel; the [2006 Internet Archive capture](https://web.archive.org/web/20060928065038/http://www.cut-the-knot.org/Curriculum/Geometry/MathPro.shtml) shows the original `applet code="MathPro"` that the rules and calculations here follow.

## The exact claim

Let the [incircle](wiki:Incircle) of ABC touch BC, CA and AB at D, E and F. Join P to A, B and C. Each line meets the circle twice; call the meeting points nearer to the vertices X on AP, Y on BP and Z on CP. The page claims that `DX`, `EY` and `FZ` are concurrent. Their meeting point is called Rabinowitz's point; the page notes that it generalises the [Gergonne point](wiki:Gergonne_point). The logic test confirms the concurrence on thousands of non-degenerate pictures (and the page's own crossing rule is transcribed a second way to check each X, Y and Z).

## The other crossings

Each of AP, BP and CP also has a far crossing with the circle; call those X′, Y′ and Z′. The page says that replacing exactly two of the three choices with far points keeps the concurrence: `DX, EY′, FZ′`, `DX′, EY, FZ′` and `DX′, EY′, FZ` all meet in a point, and the test confirms each one. It also says that `DX′, EY′, FZ′` is not concurrent, which holds for a generic P. There is a quirk the page leaves out: if P sits at a touch point, a line is tangent there, near and far crossings coincide, and even the three far lines do meet at that touch point. The test checks that exception explicitly rather than calling the page wrong.

## Why one point is enough

Nathan Bowler's proof on the page uses a [projective transformation](wiki:Projective_transformation) that fixes the incircle and sends P to the [incenter](wiki:Incenter). Such a transformation keeps tangency and concurrence, so it is enough to prove the claim with P at the incenter. Then X, Y and Z are the midpoints of the arcs opposite D, E and F, and DX, EY, FZ are the [angle bisectors](wiki:Angle_bisector) of the [contact triangle](wiki:Contact_triangle) DEF. Those three bisectors meet at its incenter. The same argument turns the internal bisectors into external ones to explain the three mixed triplets, and three external bisectors of a triangle do not all meet.

## The applet's small choices

The applet takes D, E and F as the feet of perpendiculars from the incenter to the three side lines, and uses the average of the three distances to them as the circle's radius. That average equals the radius up to rounding, and the logic test follows it exactly. A line can also miss the circle altogether; then the applet draws the three spokes from the corners to P and no cevians, which is what this page does too. The page's remark that the result is "trivial" when P lies on the incircle assumes the crossing at P is chosen on all three lines; the applet's nearest-to-the-vertex rule cannot actually pick P at all three corners at once, and the test records that.

:::tip
Try putting P at the incenter: Q jumps to the incenter of the small triangle made by the three touch points. Then turn on Show far points and drag P onto a touch point to see the exception with your own eyes.
:::
