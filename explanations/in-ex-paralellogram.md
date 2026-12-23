---
game: "Drag the corners of a triangle and watch four of its special points: the centre inside it, the point where its heights meet, and two more. Do they always make a parallelogram?"
howToPlay: Drag A, B or C with a mouse or finger, or focus a corner and use the arrow keys. Turn the layers on and press Check claim.
---

Four famous centres of a triangle seem to have nothing to do with each other: one sits inside, one where the heights meet, and two are defined by the circles that touch the sides from outside. Drag the corners of the triangle above and keep an eye on the four dots labelled H, I, V and N. They always form the same shape.

## Four centres of a triangle

The [incenter](wiki:Incenter) I is the middle of the circle that just fits inside the triangle, so it is equally far from all three sides. The [orthocenter](wiki:Orthocenter) H is where the three heights (altitudes) meet.

The [Nagel point](wiki:Nagel_point) N joins each corner to the point where the *opposite* excircle touches that side: those three lines meet at N. The [Bevan point](wiki:Bevan_point) V is the circumcenter of the triangle of the three excenters, so it is also where the perpendiculars from the excenters to the sides meet, and it is the incenter reflected in the circumcenter O.

The claim, from a 1953 problem in *Mathematics Magazine* quoted by the cut-the-knot page: H, I, V and N, in that order, form a [parallelogram](wiki:Parallelogram). The logic test checks this on every triangle the applet can draw from a 5&times;5 lattice of points and on over a thousand random ones: it always holds.

## Why it must be a parallelogram

Two lines settle it. On the Nagel line, the centroid G lies one third of the way from I to N, so `N = 3G - 2I`. On the [Euler line](wiki:Euler_line), G lies one third of the way from O to H, so `H = 3G - 2O`. Subtracting,

> `N - H = 2(O - I)`

which says the side HN is parallel to IO and twice as long. In the applet's own terms (Bankoff's solution, from Johnson's *Advanced Euclidean Geometry*): O is the midpoint of IV and S is the midpoint of IN, so OS is parallel to NV and half as long. In triangle IHN, S and U are the midpoints of IN and HN, so SU is parallel to HI and half as long; and S is also the midpoint of OU, so OS = SU. Therefore HI and NV are parallel and equal. Turn on *extra* to see OH, IN, OU and IU drawn, and *claim* to emphasise the quadrilateral.

## The nine-point circle and the other dots

The midpoint F of OH is the centre of the [nine-point circle](wiki:Nine-point_circle). The cut-the-knot page calls F the [Feuerbach point](wiki:Feuerbach_point), but that is a different point: the Feuerbach point is where the nine-point circle touches the incircle. What is true, and checked, is that F is the midpoint of OH. The page's next phrase, that F is &ldquo;also the midpoint of I&rdquo;, is garbled: no such midpoint exists.

The [centroid](wiki:Centroid) G trisects both OH and IN, and is the centroid of the triangle IOU. The point S, the midpoint of IN, is also the midpoint of HV and of OU: it is the [Spieker center](wiki:Spieker_center), the incenter of the triangle's medial triangle. U is the midpoint of HN, so it is the centre of the circle with diameter HN (the Fuhrmann circle).

## What the applet computes and never draws

The bytecode also computes the midpoints of I with each excenter, the points where the incircle touches the sides, and a circle through three points, but never uses any of them: they have no effect on the picture. The *hint* checkbox only reveals O; the interesting extra lines belong to *extra*. The cut-the-knot page still embeds the 500&times;400 Java applet, but no current browser runs Java, so this port was rebuilt from the applet's bytecode (the page's construction and the explanation's claims were both checked against it).

:::tip
Make a very thin triangle and watch H and V slide far outside the picture while I and N stay inside: the parallelogram just gets long and skinny, and the claim survives.
:::
