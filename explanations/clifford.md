---
game: Drag the ends of the lines and watch circles and meeting points appear in a pattern.
howToPlay: Drag a dot with a mouse or finger, or focus it and use the arrow keys. Turn on Circles and Intersections, and use the number buttons or keys 1&ndash;7 to show or hide lines.
---

Seven straight lines look like a tangle, but they are hiding exact circles and points. Show three lines and a circle appears. Show a fourth and the circles made from every three lines all pass through one point. Keep adding lines and the same kind of surprise alternates between a point and a circle.

## Three lines make a triangle

Three lines, no two parallel and not all through one point, cross in three separate points. Those three points are the corners of a triangle, and exactly one circle passes through them: the triangle&rsquo;s [circumcircle](wiki:Circumcircle), whose centre is equally far from all three corners. Drag an endpoint and the corners move, so the circle moves with them.

## Four lines meet at a point

Four lines contain four different triples, so there are four circumcircles. They all pass through the same extra point, the [Miquel point](wiki:Miquel_point) of the four lines. The reason can be checked with angles: at each crossing, the angle subtended by two points on a circle is equal to the angle those points subtend elsewhere on the same circle. Chasing those equal angles around the four triangles shows that the second meeting point of two of the circles lies on the other two circles as well. Four points are [concyclic](wiki:Concyclic_points) exactly when opposite angles add to 180&deg;, and that angle test is the engine for everything that follows.

## The pattern alternates — and keeps going

Now replace &ldquo;lines&rdquo; by the objects built from one fewer line. With five lines, the five Miquel points (one for each set of four) all lie on a single circle. With six lines, the six circles built from five lines all pass through a single point. With seven lines, the seven such points all lie on a single circle. The same angle chase, applied to each set of four subsets in turn, proves each step from the one before:

> `3 lines: 3 crossings on a circle &nbsp;&rarr;&nbsp; 4 lines: 4 circles through a point &nbsp;&rarr;&nbsp; 5 lines: 5 points on a circle &nbsp;&rarr;&nbsp; 6 lines: 6 circles through a point &nbsp;&rarr;&nbsp; 7 lines: 7 points on a circle`

Nothing stops at seven. Eight lines give eight circles through one point, nine lines give nine points on a circle, and the alternation continues for as many lines as you care to draw. This ordering has one practical consequence here: the five-line circle is drawn through the five meeting points, so both Circles and Intersections need to be on before it can appear — and likewise for the seven-line circle, which needs the red meeting points of the six-line sets.

## When the claim needs care

This holds only when no two lines are parallel and no three pass through one point. A parallel pair has no finite crossing to put on a circle, and three lines through one point do not make a triangle at all: their &ldquo;circumcircle&rdquo; collapses. Coincident lines are worse still. So the honest statement is: for lines in general position — every pair crossing, every three making a genuine triangle — the chain alternates between a circle through the new points and a point common to the new circles, for every number of lines from three upward.

:::tip
Turn on Circles and Intersections with four lines showing, then drag one dot and watch the magenta meeting point stay on all four grey circles. Add line 5: the new magenta circle must pass through all five meeting points. Then add lines 6 and 7 and watch a point grow into a circle, and a circle back into points.
:::
