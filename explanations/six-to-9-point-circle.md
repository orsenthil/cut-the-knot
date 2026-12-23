---
game: Nine special dots in a triangle always sit on one dashed circle, whatever shape you make.
howToPlay: Drag a corner, or pick it and use the arrow keys. Tick Show names and Show hint to see more.
---

Take any triangle ABC. Mark the midpoints `Ma, Mb, Mc` of its sides and the feet `Ha, Hb, Hc` of its [altitudes](wiki:Altitude_(triangle)). The altitudes meet at the [orthocenter](wiki:Orthocenter) H; mark also the midpoints `Ah, Bh, Ch` of AH, BH, CH. All nine lie on one circle, the [nine-point circle](wiki:Nine-point_circle). The proof shown here, by Bui Quang Tuan, gets six of them first and then all nine.

## Three helper circles

Draw the circle `(Oa)` through H, Ha and Ma, and likewise `(Ob)` and `(Oc)`. The angle at Ha between the altitude and the side is a right angle, so HMa is a diameter and `Oa` is the midpoint of HMa (tick Show hint to see the centres).

`(Ob)` and `(Oc)` both pass through H. Their other meeting point is the mirror image of H in the line `ObOc`. That line is parallel to MbMc, so parallel to BC, so at right angles to the altitude AHa: the mirror image is on the altitude. In fact it is exactly halfway between A and Ha, the open dot where the altitude crosses MbMc.

## Six points on a circle

Now the three circles meet in pairs on the three altitudes, and all pass through H. This is the setting of the theorem of six concyclic points. A lies on the line through the two points shared by `(Ob)` and `(Oc)`, their [radical axis](wiki:Radical_axis), so A has the same [power](wiki:Power_of_a_point) for both:

> `AHb &middot; AMb = AHc &middot; AMc`

(lengths counted with a sign along each side). So Hb, Mb, Hc, Mc lie on a circle. The same holds at B and at C. If those three circles were different, the three sides of the triangle would be their radical axes and would have to meet in one point or be parallel. They do neither, so it is one circle: the feet and the midpoints are [concyclic](wiki:Concyclic_points).

## From six to nine

Triangle CAH has the same three altitude feet, Ha, Hb and Hc, and its side midpoints are `Mb, Ah, Ch`. By the six-point statement they all lie on one circle, and three feet fix that circle, so it is the same circle N. Triangle ABH adds `Mc, Ah, Bh` and triangle BCH adds `Ma, Bh, Ch`. That makes nine. The logic test confirms each step on thousands of triangles.

## A gap at the right angle

The original page does not mention this: if the triangle has a right angle, H lands on that corner, two of the three feet fall together there, and two of the smaller triangles have no area. Three feet then no longer fix a circle, so the step from six to nine does not work as written. The circle is still there (as you move towards a right angle the nine points move smoothly onto it), but only `5` of the nine are different points, or `4` if the right triangle is also isosceles. An isosceles triangle without a right angle has `8` different points, and an equilateral one `6`.

This port differs a little from the Java applet: it also names `Ah, Bh, Ch`; it keeps `(Oa)` correct in an isosceles triangle, where the applet stopped updating it; when the corners are in a line it says so and draws no circle; and it adds a Reset button.

:::tip
Make the angle at one corner wider than a right angle and watch H leave the triangle. Which of the nine dots move outside with it?
:::
