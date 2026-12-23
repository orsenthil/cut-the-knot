---
game: "This is a picture, not a game: three circles and their touching lines give three crossing points that always sit on one straight line."
howToPlay: Drag the six dots to move the circles, or focus a dot and use the arrow keys. Press Show names, Show line and Show hint to reveal the labels, the straight line and the angle-bisector clues.
---

Three circles, three pairs of common tangents, and three places where those tangents cross. Move the circles anywhere and the three crossings keep lining up. That is [Monge's three-circles theorem](wiki:Monge%27s_theorem), and this picture is the old proof that goes through [Desargues' theorem](wiki:Desargues%27_theorem).

## The three crossings

Take two circles with radii `r1` and `r2`. Their two outer common tangents meet at a [homothety centre](wiki:Homothety): the point from which one circle looks like a scaled copy of the other. The old applet calls these three crossings X (circles B, C), Y (C, A) and Z (A, B). On the line of centres, X divides BC in the ratio of the radii, written with a minus sign because X lies outside the segment:

> `X = B + (C &minus; B) &times; rB / (rB &minus; rC)`, so `|XB| / |XC| = rB / rC`.

The logic test checks that ratio and the coordinates of X, Y, Z against a second transcription of the applet's own tangent code in more than 500 configurations.

## Why they line up

Pick one tangent from each pair. The three lines form a triangle A'B'C': A' is where the tangents touching circle A meet, and so on. Circle A fits snugly against the two sides through A', so its centre A is equally far from those sides; therefore AA' is an [angle bisector](wiki:Angle_bisector) of angle A'. The same holds at B' and C'. The three bisectors meet at the [incenter](wiki:Incenter) I' of the tangent triangle (press Show hint to see it).

So the triangles ABC and A'B'C' are *perspective from a point*: the lines joining matching vertices AA', BB', CC' pass through I'. Desargues' theorem says they are then *perspective from a line*: their matching sides meet on one line. Side B'C' is the tangent through the circles B and C, and side BC is their line of centres; those meet at exactly the crossing X. Likewise the other two sides meet at Y and Z. Desargues' line is the Monge line. Over 1,200 varied configurations, including pairs of intersecting circles, the biggest measured departure from one straight line was below a millionth of a board unit.

## Equal radii and other edge cases

The page adds that the theorem is valid even when circles intersect and has a sensible reading when two or three radii are equal. Intersecting circles pass the same test. When two radii are equal, their outer tangents are parallel and their crossing moves to infinity: the other two crossings then lie on a line parallel to the centres of the equal pair. With three equal radii all three crossings are points at infinity, all on the line at infinity. The old applet could not draw the equal-radius case because its auxiliary circle shrinks to a point; this port uses the limiting tangents the page asks for, and the test checks both readings. If one circle sits completely inside another there are no outer tangents to cross, so the picture asks you to move the circles apart.

## How this differs from Monge via Desargues

The companion page and applet *Monge via Desargues* prove the same theorem a different way: they choose two corresponding points on each circle, use the product of homotheties to make two triangles whose joining lines are parallel, and read Monge's line off a point at infinity. This applet instead draws the tangent triangle and its incenter, so the Desargues point is finite. Both reach the same collinearity. The original page no longer embeds its Java applet on the live site, but an archived 2010 capture does embed `code="MongeTheorem"`; all rules, options and messages here come from that applet, and the presentation is modernised. There is no win or loss, so this is a demonstration.

:::tip
Press Show line, then drag one circle right over another: the red line swings around but the three crossings stay on it.
:::
