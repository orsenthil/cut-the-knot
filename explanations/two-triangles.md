---
game: Two dots on a triangle each send a broken line round it and back; find where a line closes into a triangle.
howToPlay: Drag a corner or a dot, or focus one and use the arrow keys. Tick the boxes to show the cevians and their meeting point, the centre and the mirrored triangle.
---

A triangle, a point, and two dots on one side. From each dot a broken line runs round the triangle: parallel to one [cevian](wiki:Cevian) to the next side, parallel to the next cevian, then the third. It always comes back to the side it started from &mdash; and at two special places it closes into a triangle. The two closed triangles are always the same size, and a half turn about the centre swaps them.

## The walk that always comes home

Call the corners `A`, `B`, `C` and the meeting point of the cevians `X`. It starts at the [centroid](wiki:Centroid) `G` and can be dragged anywhere once the Cevians box is ticked. A point on `AB` has [barycentric coordinates](wiki:Barycentric_coordinate_system) `(1-s : s : 0)`. With `X = G`, draw through it a line parallel to `GB` until it meets `AC`, then parallel to `GA` until it meets `BC`, then parallel to `GC` until it meets `AB` again. One step at a time:

> `(1-s : s : 0) &rarr; (1-s/2 : 0 : s/2) &rarr; (0 : (2-s)/4 : (2+s)/4) &rarr; ((2+s)/8 : (6-s)/8 : 0)`

So the fraction you come back at is `s' = (6-s)/8`. The blue dot makes the same walk with `A` and `B` exchanged, which gives `s' = (3-s)/8`. A walk closes into a triangle exactly when `s' = s`: `s = 2/3` for the red dot and `s = 1/3` for the blue one, whatever the shape of the triangle (as long as `X` is the centroid). The logic test checked both on 40 triangles and they never varied. The applet opens with the dots at `0.7` and `0.2`, near the two closing points. Drag `X` and the closing points move with it: the test solves the same fixed-point equation for hundreds of other points too.

## Two triangles, equal and balanced

At the two closing fractions each walk is a triangle with one vertex on each side and sides parallel to the cevians. The two are congruent &mdash; the same three side lengths &mdash; and a half turn about the centre carries one onto the other, so their six corners form a hexagon with a centre of symmetry. On the equilateral triangle the applet starts with, and with `X` at the centroid, both are equilateral and together they make the [Star of David](wiki:Star_of_David). The test checked the congruence and the half turn on all 40 triangles to better than a billionth of a board unit.

## What the centre dot is

The applet's Center box shows `ComputeCenter`. It inverts the barycentric coordinates and adds them in pairs: `(x : y : z) &rarr; (1/y + 1/z : 1/z + 1/x : 1/x + 1/y)`. That is the [isotomic conjugate](wiki:Isotomic_conjugate) followed by the half-size turn about the centroid. For `X = G` both steps leave it alone, so the dot sits on `G`. For `X` at the [orthocenter](wiki:Orthocenter) it lands on the [Lemoine point](wiki:Symmedian_point), the centre of the second Lemoine circle the page names. And the claim is not just about the centroid: for any `X`, the same walk gives two closing points, two congruent triangles, and a half turn about this centre swaps them. The test checked 591 random cases.

## The Star of David, and the rest of the page

Bogomolny's page opens with a billiard ball in an equilateral table, then generalizes: parallels to the sides of the medial triangle, antiparallels to the [orthic triangle](wiki:Orthic_triangle), then alternating parallel and antiparallel, which gives the Tucker hexagons. The page names two of them the first and second [Lemoine circles](wiki:Lemoine_circle). When the cevians are the altitudes, our six points lie on one circle (the test checked it); in general they do not (checked too, with the centroid of a scalene triangle). The page describes Katsuura's iterative process &mdash; draw perpendiculars from side to side &mdash; as settling on the same two triangles.

This is a different puzzle from the other triangle ports here: [Triangles](../triangles/index.html) names a triangle by its sides and angles, [Triangular Numbers](../triangle/index.html) counts dots, [Counting Triangles II](../triangle-chain/index.html) counts small triangles, and [Triangle Rectangle](../triangle-rectangle/index.html) dissects one into a rectangle. Here the triangle is the stage, and the question is about the two triangles inscribed in it.

:::tip
Try it: tick Cevians, leave the purple dot on the centroid, and drag the red dot to two thirds of the way from A and the blue dot to one third. Both lines close and the six dots make the Star of David. Then drag the purple dot: the two triangles change but stay equal.
:::
