---
game: Drag the four corners of a shape and watch the circles that follow them all meet at one spot.
howToPlay: Drag a blue corner with a mouse or finger, or focus one and use the arrow keys. Tick the boxes to show the circles, their centres, the feet and the midpoints; press Highlight to step through the triangles or Reset to start again.
---

Choose any four corners, and each group of three makes a triangle with its own nine-point circle. The fourth corner makes a circle too, from the feet of its perpendiculars to that triangle. The surprise is that all eight circles pass through one point, even when the shape is lopsided.

## Four nine-point circles

For triangle BCD, let O be its [circumcircle](wiki:Circumcircle)'s centre and H its [orthocenter](wiki:Orthocenter). Its [nine-point circle](wiki:Nine-point_circle) has centre N at the midpoint of OH and radius R/2. It passes through the three side midpoints, the three perpendicular feet and the three midpoints from the vertices to H. The other three corners give three more such circles. The applet builds N the same way and gets the radius as the mean of the distances from N to the three side midpoints, which is exactly R/2.

## Four pedal circles

Drop perpendiculars from A onto the sides of triangle BCD. Their three feet lie on the *pedal circle* of A with respect to BCD; doing this for B, C and D gives four more circles. When the fourth corner happens to sit on the triangle's circumcircle the three feet line up: the circle flattens into a [Simson line](wiki:Simson_line), and the drawing correctly shows no circle. Tick "Pedal points" to see the twelve feet.

## The concurrence claim, checked

The original page claims: <q>for an arbitrary quadrilateral ABCD, the 9-point circles of triangles BCD, CDA, DAB, ABC and the pedal circles of the corresponding remaining point, are concurrent.</q> It first states the weaker result for a [cyclic quadrilateral](wiki:Cyclic_quadrilateral), where the pedal circles become four Simson lines. The logic test checks all 12,650 four-corner choices on a 5×5 grid (9,278 of them non-degenerate), 400 random quadrilaterals and 400 cyclic ones. The worst relative mismatch of a circle through the common point was about 2×10<sup>-14</sup> on the grid, so the claim holds as stated; on the cyclic samples the same point also lies on all four Simson lines.

## Applet quirks kept here

All six checkboxes start unticked in the applet, and clicking its canvas cycles a green triangle highlight through BCD, CDA, DAB, ABC and none — this page keeps both. The bytecode has a `DrawSimsons` flag, but no control ever sets it, so no Simson lines are drawn except as the limiting case of a pedal circle. Its Reset adds 10 to the y-coordinate before taking the sine for the third point, a harmless slip that this page reproduces, and the opening picture is therefore not quite cyclic. The yellow dot M is calculated by intersecting two nine-point circles; the applet does not draw it.

:::tip
Tick both circle boxes and drag one corner around: M stays where all the circles cross. Press Highlight to walk through the four triangles and see the perpendiculars from the missing corner.
:::
