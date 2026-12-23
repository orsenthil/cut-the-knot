---
game: A dot sits in a triangle. Move the dot and watch the three straight gaps from the dot to the sides.
howToPlay: Drag the dot, or focus it and press the arrow keys. Tick the boxes to show names, a hint, or matching coloured lengths, and press Reset to start again.
---

Move the dot towards one side and that gap shrinks, while the other two gaps grow &mdash; yet the three gaps always add to the same total: the height of the triangle. The dot is called `P`, its feet on `BC`, `CA` and `AB` are `P<sub>a</sub>`, `P<sub>b</sub>` and `P<sub>c</sub>`, and the claim is

> `PP<sub>a</sub> + PP<sub>b</sub> + PP<sub>c</sub> = h`

for every point inside an [equilateral triangle](wiki:Equilateral_triangle), and for points on a side too. This is Viviani's theorem, named after Vincenzo Viviani (1622&ndash;1703).

## Three triangles that share the big area

Join `P` to the three corners. The big triangle is split into three smaller triangles with bases `BC`, `CA` and `AB` &mdash; all the same length `s`, because the triangle is equilateral &mdash; and heights `PP<sub>a</sub>`, `PP<sub>b</sub>` and `PP<sub>c</sub>`. Their [areas](wiki:Area) add up to the area of the whole triangle:

> `(s/2)&middot;PP<sub>a</sub> + (s/2)&middot;PP<sub>b</sub> + (s/2)&middot;PP<sub>c</sub> = (s/2)&middot;h`

where `h` is the length of an [altitude](wiki:Altitude_(triangle)): the perpendicular from a corner to the opposite side. Cancelling `s/2` gives the theorem in one step. Inside the triangle the three small triangles really do fill the big one, and the three feet fall on the sides themselves, not just on the lines containing them.

## The proof you can see: stacking pieces on one altitude

Draw the lines through `P` parallel to the sides. Each one cuts off a small equilateral triangle at a corner. Now follow the hint. Let `L` be the point where the line through `P` parallel to `CA` meets `AB`. Drop perpendiculars from `L` to `BC` at `S` and to `CA` at `U`. Let `T` be where the line `LS` meets the parallel to `BC` through `P`, and `V` where it meets the parallel to `BC` through `A`. Then three lengths in the hint are the three distances in disguise:

> `TS = PP<sub>a</sub>, &nbsp; LU = PP<sub>b</sub>, &nbsp; LT = PP<sub>c</sub>`

`TS` is vertical, like the distance from `P` to `BC`, and `T` is at the same height as `P`, so the two are equal. Parallelograms formed by the parallels make the other two matches, and they also give `VL = LU`. So `VL` is the same length as `LU` &mdash; it is not a fourth piece. The vertical pieces that stack along `VS` are `VL`, `LT` and `TS`:

> `PP<sub>a</sub> + PP<sub>b</sub> + PP<sub>c</sub> = TS + LU + LT = TS + VL + LT = VS = h`

`VS` is parallel to an altitude and exactly as long, because `V` lies on the line through `A` parallel to `BC` and `S` lies on `BC` itself. Tick **Show statement** to see the equal lengths in matching colours.

## Outside the triangle, signs matter

Drag `P` outside and the three plain distances add up to more than `h`: the theorem in that form holds only inside the triangle or on a side. Count a distance as negative when `P` is on the far side of its side line from the triangle, and the signed total is `h` again, for every point in the plane. The feet are then feet on the side *lines*, and they can fall beyond the ends of the segments.

The same cancellation works for any convex polygon whose angles are all equal &mdash; a rectangle, a [regular pentagon](wiki:Regular_polygon), or a hexagon with 120&deg; corners and unequal sides. The directions perpendicular to its sides are spaced evenly, so their pushes cancel as `P` moves, and the distances to the side lines add to a constant (for a rectangle it is width plus height). Inside such a polygon every signed distance is a plain distance, so the plain sum is constant too.

:::tip
Drag `P` onto a side, then right into a corner, and watch one distance fall to zero while the total never changes. Then drag `P` outside the triangle and compare the plain sum with the signed sum in the status line.
:::
