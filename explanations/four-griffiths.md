---
game: "This is a drawing, not a game: four special dots from the triangles inside a circle always fall on one straight line."
howToPlay: Drag A, B, C, D or L, or focus a dot and use the arrow keys. Tick the boxes to show the names, the circles or the sides of the quadrilateral.
---

Take four points on one circle, join them in any order, and draw a line through the circle's centre. Each of the four triangles made from three of the points gets its own special dot on that line. The surprise is that all four dots lie on one new line, and the circles drawn from any point of the first line all pass through one place.

## One dot for each triangle

For a triangle, drop perpendiculars from a point on `l` to its three sides. The three feet lie on a circle called the [pedal circle](wiki:Pedal_triangle). Move the point along `l` and this circle changes, but it always passes through one fixed dot: the Griffiths point. The applet finds that dot as the meeting of the pedal circle with the triangle's [nine-point circle](wiki:Nine-point_circle), using two different points of `l` and keeping what the two answers share.

## The formula behind the dots

Put the circle at the centre of the [complex plane](wiki:Complex_number), make its radius 1, and turn the picture so `l` is the real axis. If the four points are `a1, a2, a3, a4`, then the dot for the triangle that leaves out `am` is

> `w_m = (a_i + a_j + a_k − a_i a_j a_k) / 2`

Because each `a` has length 1, subtracting two of these and taking conjugates gives `(w1 − w2) / (w1′ − w2′) = a1 a2 a3 a4`. The same number appears whichever pair you choose, and a fixed ratio between differences means the four dots are [collinear](wiki:Collinearity). The logic test checks this ratio and the formula on 150 configurations.

## Where the circles meet

Now pick *any* point on `l` and draw its four pedal circles. All four pass through the same point, and for points on one circle that meeting place lies on the line of the four Griffiths dots. The four nine-point circles also meet in one point. The logic test confirms all three statements on the generated configurations; if the chosen point of `l` happens to lie on the circumcircle, the pedal feet become a straight [Simson line](wiki:Simson_line) and there is no pedal circle to draw.

## What the port changes

The old applet keeps D on the circle except while you drag it, and its dot picking breaks close ties using the line from the previous repaint. Here the mathematically correct common dot is chosen instead when the two answers are within a pixel; this agrees with the formula in every tested case. The old Show names option was off on the page, so it is off here too. The bytecode transcription in the logic test agrees with this port to within half a screen pixel.

:::tip
Try dragging L onto the circumcircle: the pedal circles flatten into Simson lines, and then move it back to see all four circles meet again.
:::
