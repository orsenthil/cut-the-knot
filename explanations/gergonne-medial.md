---
game: Move a triangle and watch three lines drawn from the middles of its sides always meet at one spot.
howToPlay: Drag A, B or C, or focus a corner and use the arrow keys. Press Show hint to see why, and Check the claim to test your triangle.
---

The original page states: *&ldquo;Then the perpendiculars from the midpoints M<sub>a</sub>, M<sub>b</sub>, M<sub>c</sub> onto the opposite sides of A'B'C' are concurrent.&rdquo;* Drag the corners and watch the three red lines. They keep meeting at the same magenta point, however the triangle is stretched.

## Two triangles inside one

Join the middles of the sides and you get the [medial triangle](wiki:Medial_triangle) M<sub>a</sub>M<sub>b</sub>M<sub>c</sub>. Each of its sides is parallel to a side of ABC. The [incircle](wiki:Incircle_and_excircles) of ABC touches BC, CA and AB at A', B', C'; those three points form the Gergonne (contact) triangle. The applet drops a perpendicular from each midpoint onto the far side of that contact triangle and calls the feet D, E and F. It crosses the first two perpendiculars to get T.

## Why the three lines meet

The two tangents drawn from A to the incircle have the same length, so triangle AB'C' is isosceles. Its base B'C' is therefore perpendicular to the [angle bisector](wiki:Angle_bisector) from A. The perpendicular from M<sub>a</sub> to B'C' is parallel to that bisector. Because the medial triangle is a half-turned, half-size copy of ABC under a [homothety](wiki:Homothety), that same line bisects the angle at M<sub>a</sub>. The other two perpendiculars bisect the angles at M<sub>b</sub> and M<sub>c</sub>, and three angle bisectors of one triangle always meet.

## Where T sits, and the way back

The meeting point is the [incenter](wiki:Incenter) of the medial triangle: if I is the incenter of ABC, then `T = (A + B + C - I) / 2` (treating the corners as vectors). The logic test checks this identity, all three right angles and the concurrence on 19,000-plus triangles, including obtuse and very thin ones, and finds no counterexample. This also proves the reverse claim: by [Maxwell's theorem](wiki:Maxwell%27s_theorem), orthology is symmetric, so the perpendiculars from A', B', C' to the sides of the medial triangle meet at I. Here that is easy to see: each side of the medial triangle is parallel to a side of ABC, so those three lines are just the radii of the incircle.

The applet has only the two switches &ldquo;names&rdquo; and &ldquo;hint&rdquo; and no win or loss, so this page is a demonstration. Its Reset and Check the claim buttons only change what is shown; the geometry is the applet's own. The two copies of the applet on the original page differ only in whether names are shown at first; this page starts with them on, as in the explained copy.

:::tip
Press Show hint, then make the triangle almost flat. The equal-angle marks still fit, until the triangle is too thin to measure.
:::
