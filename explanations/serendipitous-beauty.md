---
game: Spin a flower-shaped surface that was made by mistake, and see if you can tell which way it is turning.
howToPlay: Drag the picture to give it a push, or use the arrow keys. Change the numbers and the drawing style below.
---

Alexander Bogomolny wrote that he made a mistake while programming a [M&ouml;bius strip](wiki:M%C3%B6bius_strip) and got this surface, which he did not know how to describe. The program itself tells us what it is.

## One missing plus sign

Go round a circle by the angle `t` and carry a short segment that tips over by `&phi; = Ht/2`, where `H` is the Complexity box. A point at distance `v` from the middle of the segment, `-1/4 &le; v &le; 1/4`, belongs on the strip at

> `((1 + v sin &phi;) cos t, (1 + v sin &phi;) sin t, v cos &phi;)`

The applet draws

> `(v sin &phi; cos t, v sin &phi; sin t, v cos &phi;)`

The `1 +` has become `1 &times;`. Subtracting the circle of radius 1 slides the middle of every segment to one point, the centre. For odd `H` the last segment still joins the first upside down, as on the strip.

## A cone over a curve on a ball

So the surface is `v&middot;u(t)`, where `u(t) = (sin &phi; cos t, sin &phi; sin t, cos &phi;)` has length 1. It is made of straight lines through one point: a [cone](wiki:Conical_surface), though not a round one. The curve it follows on the ball is a [Cl&eacute;lie curve](wiki:Cl%C3%A9lie). Its edge lies on a ball of radius 1/4: one closed loop when `H` is odd, two when it is even. In one trip round, the upright segment is used `H` times, and each flat patch of the drawing is two triangles meeting tip to tip at the centre.

At `H = 2` the curve is [Viviani's curve](wiki:Viviani%27s_curve), and the whole surface fits one equation: `x&sup2;(x&sup2; + y&sup2;) = y&sup2;z&sup2;`.

At `H = 0` nothing tips over, so every segment is the same line. The same happens when the segments you sample all land upright: when `H` is a multiple of the number of grid lines, such as 5 and 5, or 10 and 5. The test tried every setting of both boxes and found no other flat ones.

## Which way is it turning?

The page of the applet suggests Solid with Transparent color, and watching one of the cones while the surface turns freely. The turning can seem to change direction. A flat picture says little about what is near and what is far: here perspective changes lengths by less than a tenth. Swap near and far and the picture hardly changes, but the motion reads backwards, as in the [kinetic depth effect](wiki:Kinetic_depth_effect). The surface is also the same on both sides of its centre, so the swapped reading is not even a different shape: it is this one given half a turn about your line of sight. What your eyes make of it no test can check.

## How the old program painted it

It painted the patches seen from behind first and those seen from the front on top. Within each group it meant to paint far patches before near ones, using the average depth of their four corners. Here the corners come in opposite pairs, so every average is exactly zero, however the surface is turned. The sorting only shuffled the patches, differently on every frame. This page keeps the shuffle of the first frame, so solid pictures do not flicker, and the overlaps you see are not a true view of what is in front.

At complexity 0 the old program's opening picture was blank; here you see the line (a dot until you give it a push, because you look along it). It also kept a right-click from the strip program for hiding a patch. On crossed patches it could only catch a very thin sliver, so it is left out. The Complexity box was spelled "Compexity". The Stop/Spin, Reset, Bigger and Smaller buttons are new, and size now has limits. If your device asks for less motion, the surface starts at rest.

:::tip
Try complexity 2 with 200 grid lines, then 10 with 25. For the illusion, choose Solid and Transparent color, press Spin, and stare at one cone.
:::
