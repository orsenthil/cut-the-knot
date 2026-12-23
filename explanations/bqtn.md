---
game: Drag the corners of a shape and watch a chain of touching circles grow around it.
howToPlay: Drag a corner or the point P with a mouse or finger, or focus a point and use the arrow keys. Change the number of sides, then press Check the chain.
---

This illustration shows a theorem of Bui Quang Tuan: a chain of circles inscribed in the corners of a polygon comes back to where it started. Drag the corners and the chain changes with them, but the closing never does — as long as the number of sides is odd.

## Where each circle's centre sits

Point P starts the chain on the [angle bisector](wiki:Angle_bisector) at the first corner. The first circle is centred at P and touches the first side at a point called T. To draw the next circle, follow the perpendicular to that side through T: its centre must lie there to touch the side at the same spot. It must also lie on the angle bisector at the next corner, so that it fits that corner. The two lines meet in exactly one place, and that is the next centre. The radius is just the distance from the new centre to T.

## Why the circles touch

Two circles in a row share the same touch point T on a side, so their centres lie on one line through T. If their radii are `r` and `R`, the centres are `r + R` apart when they sit on opposite sides of T, and `|R - r|` apart when one sits inside the other. Either way they touch at T, which is why the picture looks like a chain. The logic test checks this, and that every centre really lies on its corner's bisector, on hundreds of shapes.

## The chain closes — for odd sides

> `after 2n steps, the last circle returns to the first: C<sub>2n</sub> = C<sub>1</sub>`

That is the claim on the original page, and the logic test confirms it on dozens of odd-sided polygons from 3 to 21 sides, with the corners dragged into many different shapes. The page only promises this for odd `n`, and that matters: the same test finds even-sided chains that do *not* close. Try switching sides from 5 to 6 and press Check the chain to see it happen. Very flat shapes can also make the construction break down, because two of the applet's own lines become parallel; the page says nothing about those.

## Regular shapes and the pair counter

For a [regular polygon](wiki:Regular_polygon), the page says the chain may have length 1 or `2N`. Both happen here: with a triangle, dragging P to the centre makes every circle the triangle's [incircle](wiki:Incircle_and_excircles), so the chain repeats after one step; otherwise all `2N` steps are needed. The pair counter mirrors the applet: it marks the touching pair numbered from 0 to `2n - 1`, and at `2n` every circle gets the same colour.

:::tip
Try a triangle with P at its centre, then drag P to a corner: watch one circle shrink as the rest grow, and check that the chain still closes.
:::
