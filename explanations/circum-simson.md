---
game: Four dots sit on one circle, and two straight lines run from the opposite dots P and Q. Watch where the lines cross as you move the dots.
howToPlay: Drag a blue dot with a mouse or finger, or focus one and use the arrow keys. Tick the boxes to show the crossing lines, the feet, the midpoints and the path of the crossing point; press Reset to start again.
---

Drag P around the circle and the two long lines turn with it, yet they always cross at a right angle, and their crossing point keeps to a smaller circle. The original cut-the-knot article, now illustrated with a GeoGebra figure, describes exactly the Java applet ported here.

## Two lines, one right angle

Drop perpendiculars from P onto the three sides. Their feet lie on one straight line, the [Simson line](wiki:Simson_line). The point Q is opposite P on the [circumcircle](wiki:Circumcircle), and its three feet give a second Simson line. The two are always perpendicular. The logic test checks 300 random triangles and 72 places for P on the starting circle: the angle is 90° to better than a millionth of a radian.

## The path of the crossing point

As P moves, the crossing point M traces a circle whose centre is halfway between the circumcentre O and the [orthocenter](wiki:Orthocenter) H, and whose radius is half the circumradius. That is the [nine-point circle](wiki:Nine-point_circle): it also passes through the three side midpoints A', B', C'. The test confirms that M stays on it, and that A' is the midpoint of P<sub>a</sub>Q<sub>a</sub>, just as the article's proof says.

## Why the lines are at right angles

Hubert Shutrick's proof uses [cyclic quadrilaterals](wiki:Cyclic_quadrilateral): C, P, P<sub>a</sub>, P<sub>b</sub> lie on one circle and C, Q, Q<sub>b</sub>, Q<sub>a</sub> on another. Equal [inscribed angles](wiki:Inscribed_angle) give angle P<sub>a</sub>P<sub>b</sub>C = angle QQ<sub>a</sub>Q<sub>b</sub>; since one pair of sides is perpendicular, so is the other: P<sub>a</sub>P<sub>b</sub> ⟂ Q<sub>a</sub>Q<sub>b</sub>. Tick "angles" for the circles and "perpendiculars" for the six feet.

## A small applet quirk

The applet's own foot routine returns P itself when P lies within `sqrt(0.1)` of the end of a side. Very near a vertex — or near the point opposite it, where Q sits — that snaps one foot and the exact theorem is off by a hair. The port keeps the applet's rule so the test matches its computation on every drawing; outside that tiny zone the claims hold to a ten-millionth of the circle's radius. The applet shows the traced points only while you drag; this page draws the whole circle for you.

:::tip
Tick Simson lines and Trace circle, then drag P all the way round: the orange dots draw the nine-point circle. Press Reset to return to the starting triangle.
:::
