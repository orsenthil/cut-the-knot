---
game: Explore two circles and the special circle that sits between them, then watch a third circle meet both at the same angle.
howToPlay: Drag the five dots with a mouse or finger, or focus a dot and use the arrow keys. Press Check the angles to test what you see; the other buttons show guide lines, names and angle marks.
---

Two straight lines have an angle bisector. Two circles have something just like it: a special circle between them. Move the dots and watch what stays true.

## From lines to circles

An [angle bisector](wiki:Angle_bisector) splits the gap between two lines into two equal parts. Do the same for two circles: there is a circle that plays the same role, and the old French name for it is *cercle bissecteur* — bisectal circle. Two lines actually have two bisectors, and two circles have two bisectal circles too. The applet shows the external one at first; the button here lets you see the other.

## Where the bisectal circle sits

Call the centres O1 and O2 and the radii r1 and r2. The external [homothety](wiki:Scaling_(geometry)) centre Q is the point from which one circle looks like a scaled copy of the other:

> `Q = (r2·O1 &minus; r1·O2) / (r2 &minus; r1)`

The bisectal circle sits at Q with radius

> `rho² = (dist(Q,O1) &minus; r1) · (dist(Q,O2) + r2)`

That number is the power of an [inversion](wiki:Inversive_geometry) which swaps the two circles: invert any point of (O1) and it lands on (O2). The logic test checks this at hundreds of configurations, including circles that cross each other and circles of very different sizes.

## The equal-angle test

Drag the dot T. A circle centred there and drawn [orthogonal](wiki:Orthogonality) to the bisectal circle has radius `R = sqrt(dist(T,Q)² &minus; rho²)`. Inversion leaves this test circle where it is and keeps angles the same, so where it cuts the two given circles the angles must match:

> `angle at S1 = angle at S2`

That is what Check the angles measures, in degrees, at the two crossing points S1 and S2. The page calls this being *isogonal*. The logic test found the two angles equal to within a tiny rounding error at every configuration where the test circle reaches both circles.

## Equal sizes, and the other circle

The page says Q goes to infinity when the two circles have the same radius. Then the bisectal circle becomes a straight line: the perpendicular bisector between the centres. The original applet cannot draw this case and leaves the picture blank; this page draws the line so you can see what the page describes. Move a radius dot and the line bends into a circle.

The second circle sits at the internal homothety centre. Its inversion power is negative, so the equal-angle claim does not carry over to it: with T away from the line of symmetry the logic test found different angles there. The page itself notes that the applet only presents the external case, and this port says the same when you press Check the angles in that mode. The two contact points of a tangent test circle are in any case linked by [Monge's three-circles theorem](wiki:Monge%27s_theorem).

:::tip
Try making one circle much bigger than the other: Q slides close to the small circle, and the bisectal circle shrinks with it.
:::
