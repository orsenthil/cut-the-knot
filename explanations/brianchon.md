---
game: Six dots sit on a circle and make a hexagon around it; watch its three long diagonals meet in one spot.
howToPlay: Drag a dot with a mouse or finger, or focus one and use the arrow keys. Press Check the theorem to find the meeting point, and try the two checkboxes.
---

This is a picture with a surprise. Move any of the six dots on the circle and the shape changes completely, yet three long lines inside it still meet at the same kind of single point.

## A hexagon wrapped around a circle

At each dot there is just one line that touches the circle without cutting it: the [tangent](wiki:Tangent). Two neighbouring tangents cross at a corner of a [hexagon](wiki:Hexagon), so every side of that hexagon touches the circle. The logic test checks this on hundreds of different arrangements: all six dots stay on the circle, and every side stays a tangent.

## The three long diagonals

Join each corner to the corner opposite it. These are the "major" diagonals, drawn here in the accent colour. [Brianchon's theorem](wiki:Brianchon%27s_theorem) says the three always meet at one point. The test drew 500 random hexagons around the circle and measured how far the third diagonal is from the crossing of the first two; it is zero to the last decimal place.

> `diagonal 0 &cap; diagonal 1 = diagonal 2 &cap; (any of the three)`

The original page states the theorem for any conic, not just a circle: an ellipse, say, is a circle seen through a [projective map](wiki:Projective_transformation), and such a map keeps lines straight and keeps meeting points together. This port draws the circle case the Java applet drew.

## Why they meet: poles and polars

Join the six points where the sides touch the circle. That makes a second hexagon, now inside the circle. Its three pairs of opposite sides meet in three points that lie on one line, which is [Pascal's theorem](wiki:Pascal%27s_theorem). With respect to the circle, each of those three points has a [polar](wiki:Pole_and_polar) line, and those polars are exactly the three long diagonals of the outer hexagon. Points on one line give lines through one point, so the diagonals meet. The test computes Pascal's line and its pole and confirms that the pole is the very point where the blue diagonals cross.

A quadrilateral around a circle is the same story with two pairs of dots pulled together: the test checks that case too, and the lines still concur.

## The two extra checkboxes

**Extend Lines** draws the three diagonals all the way across the picture, as the old applet did. **Additional Concurrencies** adds the three chords joining dot A to D, B to E and C to F. Despite the checkbox's name, those chords are not forced to meet: near the starting dots they almost do, and after a good drag they clearly do not. The test measures this and reports the honest result; the page's theorem is only about the three diagonals of the circumscribed hexagon.

:::tip
Try dragging one dot very close to its neighbour. The corner between them flies far away, and Extend Lines shows where its diagonal went.
:::
