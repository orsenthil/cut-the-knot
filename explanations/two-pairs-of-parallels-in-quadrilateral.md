---
game: "This is a picture, not a game: four corners make a quadrilateral, and the new line joining E and F stays parallel to side BC."
howToPlay: Drag the corners A, B, C and D, or focus a corner and use the arrow keys. Tick the boxes to show names or the matching angles.
---

A quadrilateral looks free to collapse however you drag it, yet two of the new lines are tied to a side: the line through `A` parallel to `CD` meets `BD` at `E`, and the line through `D` parallel to `AB` meets `AC` at `F`. Join `E` to `F` and the joining line stays parallel to `BC` &mdash; with two qualifications below about when this happens only in a limiting sense, so it is the side `BC` itself, and when `E` and `F` are not defined at all.

## One ratio along each diagonal

Let `I` be where the diagonals `AC` and `BD` cross, and measure signed lengths from `I`. In triangle `ICD` the line through `A` is parallel to `CD`, so looking along the two sides from `I` gives `IE/ID = IA/IC`. In triangle `IAB` the line through `D` is parallel to `AB`, so `IF/IA = ID/IB`. Multiplying the two equalities the middle terms cancel:

> `IE/IB = (IE/ID)(ID/IB) = (IA/IC)(IF/IA) = IF/IC`

Now `E` lies on the line `IB` and `F` lies on the line `IC`, and `IE/IB = IF/IC` with signed lengths is exactly the converse of [Thales' theorem](wiki:Thales%27_theorem) in triangle `IBC`. It says `EF` is parallel to `BC`. Signed lengths matter here: the same equality written with unsigned lengths alone would not force the lines to be parallel, because points could sit on opposite extensions. This argument uses a finite crossing point `I` away from the corners; when `AC` is parallel to `BD` there is no such finite `I`, yet `EF` is still parallel to `BC`, as dragging to that position shows.

## The same figure read with similar triangles

Let `M` be where `AE` meets `DF`, `G` where `EF` meets `AB` and `H` where `EF` meets `CD`. These are the dashed segments and dotted points in the drawing. Because `AE` is parallel to `CD` and `DF` is parallel to `AB`, pairs of [similar triangles](wiki:Similar_triangles) appear: `DFH` with `MFE`, `AEF` with `CHF`, and `ABE` with `MDE`. Their matching sides give, as ordinary lengths,

> `DH/FH = EM/EF`, &nbsp; `CH/AE = FH/EF`, &nbsp; `EM/AE = DE/BE`

so `DH/CH = EM/AE = DE/BE`. With signed lengths measured from `D` that last equality is the Thales condition at the vertex of angle `BDC`, and again `EF` comes out parallel to `BC`. These length equalities are useful only when every named point exists and no denominator is zero &mdash; in particular they break down exactly in the next section's special case.

## When AB is already parallel to CD

If `AB` is parallel to `CD`, the line through `A` parallel to `CD` is the line `AB` itself, so it meets `BD` at `B`: `E` coincides with `B`. Likewise the line through `D` parallel to `AB` is the line `CD`, so `F` coincides with `C`. Then `EF` is not a new line at all &mdash; it is the side `BC` itself. That is parallel only in the inclusive sense that a line is parallel to itself; the drawing says so in words.

More generally, `EF` is parallel to `BC` only when the two constructed lines each meet their diagonal in a single point and `E` and `F` are different points. If `CD` is parallel to `BD`, the line through `A` parallel to `CD` never meets `BD` in just one point, so nothing is drawn for `E`; if `AB` is parallel to `AC`, `F` is not drawn. If `E` and `F` land on the same point &mdash; for example when a corner lies on a diagonal &mdash; the line `EF` has no direction.

## Two scalings, and a point at infinity

With the same finite crossing point `I`, think of two scalings centred at `I`: a [homothety](wiki:Homothety) sending `B` to `D` also sends `A` to `F`, and one sending `D` to `E` also sends `C` to `A`. Composing the two scalings sends `B` to `E` and `C` to `F`, so it sends the whole side `BC` to `EF`; a scaling centred at `I` sends a line not through `I` to a parallel line, which is the result again. Like the ratio argument, this needs `I` finite and different from the corners.

There is also a projective view. Add the point at infinity in direction `AB`, call it `ab`, and the point at infinity in direction `CD`, call it `cd`. The six points `A, C, B, D, ab, cd` lie on the two lines `AB` and `CD`, a degenerate conic, and [Pappus' theorem](wiki:Pappus%27s_hexagon_theorem) applied to that hexagon says the three opposite-side intersections are collinear. Those intersections are `F`, `E`, and the point where `BC` meets the line `(ab)(cd)` &mdash; which is the line at infinity, so that third point is the point at infinity in direction `BC`. A line through `E` and `F` passing through a point at infinity in direction `BC` is parallel to `BC`. This holds only when `ab` and `cd` are different points, that is, when `AB` is not parallel to `CD`; the parallel case is the special one above.

:::tip
Try ticking "Hint angles" to see the matching angles for the two new parallels, then drag a corner until `AB` looks parallel to `CD` and watch `E` move onto `B` and `F` onto `C`.
:::
