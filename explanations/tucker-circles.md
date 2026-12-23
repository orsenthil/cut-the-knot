---
game: A triangle with a point sliding on one side, and a zigzag across it that always lands back where it started; there is nothing to win or lose.
howToPlay: Drag the corners of the triangle or the point on the side. Tick the boxes to show the little triangle or the circle.
---

Slide the point P along the side AB of a triangle and draw a six-sided zigzag that takes turns being parallel to the triangle's sides and to the sides of the triangle's altitude feet. Two things come out the same every time: the zigzag closes, and its six corners sit on one circle.

## The zigzag that always closes

Let D, E and F be the feet of the altitudes from A, B and C. Starting at P on AB, draw a line parallel to DF: it meets BC at Q<sub>1</sub>. Through Q<sub>1</sub> draw a line parallel to AB: it meets CA at Q<sub>2</sub>. Then parallel to EF to Q<sub>3</sub> on AB, parallel to AC to Q<sub>4</sub> on BC, parallel to DE to Q<sub>5</sub> on CA, and finally parallel to BC: it meets AB again.

The last point is exactly P, wherever P started. The reason is that each line is either *parallel* or *antiparallel* to a side of ABC, and the two kinds alternate. Antiparallel means "same angle, mirrored": a line that makes with one side the angle the opposite side makes with another. The original page proves that any such alternating hexagon closes, by showing that the closing side is parallel to the side it must be, and then that the two possible starts give the same finish.

## Why the six corners share a circle

The page's proof uses two [isosceles trapezoids](wiki:Isosceles_trapezoid). In the quadrilateral P Q<sub>1</sub> Q<sub>2</sub> Q<sub>3</sub>, the sides Q<sub>1</sub>Q<sub>2</sub> and Q<sub>3</sub>P are both parallel to AB, so it is a trapezoid, and its two base angles are equal; the same is true of Q<sub>2</sub>Q<sub>3</sub>Q<sub>4</sub>Q<sub>5</sub>. An isosceles trapezoid is cyclic, so its four corners lie on a circle. That gives `PQ<sub>1</sub> = Q<sub>2</sub>Q<sub>3</sub> = Q<sub>4</sub>Q<sub>5</sub>`: the three antiparallel sides are equal. Two of the circles share three points, so they are the same circle, and all six points lie on it. These are the *Tucker circles*, named after Robert Tucker.

A further fact, checked in the test: the circle's centre always lies on the line from the triangle's circumcentre to its [symmedian point](wiki:Symmedian), so sliding P sweeps out a whole family of circles.

## The orthic triangle

The three altitude feet form the [orthic triangle](wiki:Orthocenter). Because BE is perpendicular to AC and CF is perpendicular to AB, the angles at E and F are right angles, so B, C, E and F lie on the circle with diameter BC. That is exactly what makes EF antiparallel to BC: `∠AEF = ∠ABC`. The other two sides work the same way, and that is why the zigzag can use the orthic sides as its antiparallel directions. Tick "Show orthic triangle" to see it.

## What the applet draws

For each new corner Q on a side XY the applet draws the two pieces QX and QY, then the zigzag side in colour. The circle is the one through Q<sub>1</sub>, Q<sub>2</sub> and Q<sub>3</sub>, with the radius averaged over the three distances; all six points are [concyclic](wiki:Concyclic_points), so the average is exact and keeps the drawing steady. If the three points are collinear the applet falls back to the triangle's own circumcircle.

One quirk: the applet treats two lines as parallel whenever a determinant is smaller than 1, which on a small drawing throws away a few real circles; this port uses a much smaller threshold instead. The applet's own info text calls it "a demonstration of the regular {n/d} polygons", a leftover from a sibling applet: the picture is Tucker circles. The live cut-the-knot page no longer shows the Java applet (the archived copy does).

:::tip
Try dragging P to a corner: the six points collapse towards a vertex of the triangle. Then pull a triangle corner far out and watch the circle grow.
:::
