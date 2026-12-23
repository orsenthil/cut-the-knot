---
game: "A triangle has a special point K inside it: stretch the triangle from K and watch a second triangle grow."
howToPlay: Drag A, B or C with a mouse or finger, or focus one and use the arrow keys. Slide the stretch, and tick the boxes to show the circle, the hexagon and more.
---

This is a picture to explore, not a game. K is the Lemoine point of the triangle, and the red triangle is its image under a stretch centred at K. Wherever the stretch is set, the six places where the sides of the two triangles cross lie on one circle. The cut-the-knot page [Tucker Circles Through Homothety](https://www.cut-the-knot.org/Curriculum/Geometry/TuckerByHomothety.shtml) states this; each claim below is checked by the logic test over 269 triangles and 27 stretches.

## The Lemoine point

A [median](wiki:Median_(geometry)) joins a corner to the midpoint of the opposite side. Mirror it in the [angle bisector](wiki:Angle_bisector) at that corner and it becomes a [symmedian](wiki:Symmedian). The three symmedians meet at K, the [Lemoine point](wiki:Symmedian_point). In barycentric coordinates, which weigh the three corners, K is `(a² : b² : c²)`, the three side lengths squared. The applet builds K by exactly that mirror trick: reflect the midpoint of a side in the bisector from the opposite corner, then cross two of the lines you get. The test confirms that this K equals the `a² : b² : c²` formula, and that each symmedian cuts the opposite side in the ratio of the squares of the neighbouring sides.

## Stretching from K

A [homothety](wiki:Homothety) (a stretch) with centre K and factor T sends each point P to `K + T (P − K)`. It sends every line to a parallel line, so the red triangle A'B'C' has its sides parallel to ABC's and is `|T|` times as big; a negative T puts it on the other side of K, turned half way round. The slider runs from -4 to 4 and the applet starts at T = -0.5. Because the stretch keeps the barycentric weights, K is the Lemoine point of A'B'C' as well - the page's "two triangles homothetic in their common Lemoine point" - and the test checks that too.

## Tucker's hexagon and circle

Each side of ABC meets two sides of A'B'C', giving six crossings. The page says Tucker hexagons - hexagons inscribed in a triangle whose sides alternate between parallel to the triangle's sides and parallel to its [orthic triangle](wiki:Orthic_triangle)'s - are always cyclic. Every hexagon built here is: the test fits one [circle](wiki:Concyclic_points) through all six crossings for every stretch of every triangle it tries. The applet draws the circle twice, once through three crossings and once through the other three; the test confirms the two are the same circle, and that its centre is the midpoint of the circumcentres of the two triangles, as the page's proof-without-words says. Walking round the hexagon, three sides lie on the sides of A'B'C' and the other three are [antiparallel](wiki:Antiparallel_(mathematics)), equal in length and parallel to the sides of the orthic triangle - the page's "antiparallel sides are always equal", confirmed. The reason is that a symmedian bisects every line antiparallel to the opposite side: in the parallelogram whose diagonal joins a corner to its image, the other diagonal is such an antiparallel.

## The Base Triangle box

The page's explanation goes on to say: double the red triangle about K and "the base triangle is then found as the [pedal triangle](wiki:Pedal_triangle) of K". The applet does draw the pedal triangle of that doubled triangle - the feet of the perpendiculars from K to its sides - but the test shows what those feet really are: the pedal triangle of K in ABC, stretched about K by 2T. They are not ABC itself; the claim failed in every case the test tried. What is true, and visible, is that the three lines from each foot to the midpoint of the opposite side all pass through K, because K is the [centroid](wiki:Centroid) of its own pedal triangle.

:::tip
Set the stretch to 0.5: the feet are then exactly the pedal triangle of K. Slide towards 1 and watch the hexagon shrink onto the triangle.
:::
