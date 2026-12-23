---
game: Drag the corners of a triangle and watch six dots always stay on one circle.
howToPlay: Drag A, B or C, or drag an M point to slide all three M points together. Focus a point and press the arrow keys to move it, and tick the boxes to show more lines.
---

A triangle cut by its medians falls into six small triangles. Their six circumcenters look scattered, yet they always lie on a single circle &mdash; even while you slide the picture around. The catch is in the conditions: the middle point must be the [centroid](wiki:Centroid), and the three M points must always move together.

## Six small triangles, six circumcenters

Draw the three [medians](wiki:Median_(geometry)) of triangle `ABC`. They meet at the centroid `G`, and with the side midpoints `MA`, `MB`, `MC` they make six small triangles: `A MB G`, `MB C G`, `C MA G`, `MA B G`, `B MC G` and `MC A G`. The [circumcenter](wiki:Circumcenter) of a triangle is the point equally far from its three corners. Each of the six small triangles has such a point, and the claim is that all six points lie on one circle.

## Slide the M points together

Keep `G` fixed and let each M point slide along its own median: `Mk = G + u (G − Vk)`. The side midpoints are the case `u = 1/2`. Every value of the common slide `u` gives a [homothetic](wiki:Homothety) copy of the starting M triangle, centred at `G`, and the six circumcenters stay concyclic for every value &mdash; with one honest exception: at `u = 0` all three M points sit on top of `G`, the small triangles collapse to segments, and there is nothing whose circumcenter can be taken. A flat triangle has the same problem for every slide.

One slide value is special. At `u = 1` we get `GMA = AG`, and because the three medians share the same slide, `GMB = BG` and `GMC = CG` at the same moment. The six small triangles are then all congruent, the trapezoids below become rectangles, and the circle is centred at `G` itself. At the other end, `u = −1` puts each M point on its own vertex, and the six circumcenters merge in pairs into the three corners of the triangle called `S` below, each corner visited twice.

## Perpendicular bisectors, trapezoids, and the circle

A circumcenter of a small triangle lies where two [perpendicular bisectors](wiki:Perpendicular_bisector) cross: one bisector of a segment `G` to a vertex, which never moves, and one bisector of a segment from `G` to an M point, which slides. The three still bisectors form a fixed triangle `S`, and the three sliding bisectors form a second triangle `D`, a homothetic copy of `S` whose size grows in proportion to `|u|`. Each circumcenter is a meeting point of one side of `S` with one side of `D`, so as you drag, the six points glide along the sides of `S`, two on each side &mdash; tick *Bisectors* to see the six lines.

Join the six circumcenters in hexagon order. Opposite sides are parallel, because each pair is perpendicular to the same median. The two sides of an opposite pair, joined by the matching sides of the two circumcenter triangles, make a [trapezoid](wiki:Trapezoid) whose legs are equal: the two circumcenter triangles are congruent, so their corresponding sides match. A hexagon whose opposite sides are parallel is cyclic exactly when those three trapezoids are isosceles &mdash; and here they are isosceles for every slide value, so the six points lie on a circle. Press `++` to highlight the three trapezoid pairs one at a time. The centre of that circle is not fixed: it travels along the line through `G` and the circumcenter of `S` as the slide changes.

Both of the conditions really are needed. Replace `G` by any other middle point, keeping the M points at the side midpoints, and the six circumcenters are no longer concyclic. Move just one M point on its own and the circle breaks too.

## Two points that refuse to move

Turn on *More circles*. Besides the main circle you get six dashed circles, each through two circumcenters of one triangle, the two matching circumcenters of the other, and the corner of `S` where their sides meet. The three dashed circles of one family all pass through a single extra point, and likewise for the other family &mdash; and those two pivot points do not move at all while you slide. They are the two [Brocard points](wiki:Brocard_points) of triangle `S`. `G` turns out to be the [Lemoine point](wiki:Symmedian_point) of `S`, and the line through `G` and the circumcenter of `S` &mdash; the same line the circle's centre travels along &mdash; is the perpendicular bisector of the segment joining the two Brocard points.

:::tip
Slide the M points slowly to the exceptional position `u = 1` and watch the trapezoids straighten into rectangles. Then slide all the way to `u = −1`: where has the circle gone, and why is it now the circumcircle of `S`?
:::
