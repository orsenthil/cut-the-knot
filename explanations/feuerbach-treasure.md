---
game: "This is a drawing, not a game: four different triangles share one circle."
howToPlay: Drag A, B or C, or focus one and use the arrow keys. Press the triangle buttons to show the circles that touch the shared one.
---

Move one corner of the triangle and almost everything in the picture changes. One circle does not: the same circle goes on touching the circles of all four triangles at once.

## One corner becomes the orthocenter

The [orthocenter](wiki:Orthocenter) H is where the three altitudes of ABC meet. Now look at the other three corners: because AH is perpendicular to BC, A is the orthocenter of BCH, and the same holds for B in CAH and for C in ABH. The four points A, B, C, H are an orthocentric group: each one is the orthocenter of the triangle made by the other three.

## Four triangles, one nine-point circle

Every triangle has a [nine-point circle](wiki:Nine-point_circle). It passes through the midpoints of the three sides, the feet of the three altitudes, and the points halfway from the orthocenter to each corner. Since the four triangles here swap the roles of their corners and their orthocenter, those nine points come from the same four points every time: all four triangles have exactly the same nine-point circle. The applet builds it as the circumcircle of the three side midpoints; the logic test checks that its centre and radius agree for all four triangles on hundreds of shapes.

## Sixteen circles touch it

By [Feuerbach's theorem](wiki:Feuerbach%27s_theorem), the nine-point circle of a triangle touches its [incircle](wiki:Incircle_and_excircles) and all three excircles. Each of the four triangles has four such circles, so the shared circle touches `4 &times; 4 = 16` circles. The page says "in general", and that matters: if ABC has a right angle then H lands on a corner, two of the triangles collapse, and only eight circles remain. The logic test checks the sixteen circles are distinct for ordinary triangles and confirms this exception.

## Where the dot lands

The applet finds each touching point by starting at a small circle's centre and moving towards the nine-point centre by the fraction `r / d` of the gap, where `r` is the small circle's radius and `d` the distance between centres. For an excircle the two circles meet between their centres; for the incircle, which sits inside the nine-point circle, the touch point is on the far side, so the step is subtracted: `d = R &minus; r` instead of `d = R + r`. The test puts a dot on all sixteen pairs and checks each one lies on both circles.

:::tip
Try pressing all four triangle buttons, then drag a corner until one angle is a right angle: watch two sets of circles disappear while the purple circle stays put.
:::
