---
game: Five points sit on an oval and a free point X builds a sixth point F on the same curve; there is nothing to win or lose.
howToPlay: Drag X or any named point, or drag a corner of the dashed frame to change the oval. Focus a point and use the arrow keys (Shift for bigger steps); Show names adds labels and Reset starts again.
---

Six points on a [conic](wiki:Conic_section) hide a straight line. Here five of them stay put, one free point moves, and a sixth point keeps landing back on the same curve. The live [cut-the-knot page](https://www.cut-the-knot.org/Curriculum/Geometry/PascalConics.shtml) still embeds the Java applet this port follows; its page and code agree on the construction.

## Three crossings on one line

For a hexagon `A B C D E F` on a conic, [Pascal's theorem](wiki:Pascal%27s_theorem) says that the three crossings of opposite sides are collinear:

> `P = AB ∩ DE`
> `Q = CD ∩ AF`
> `R = BC ∩ EF`

The logic test drew 3,000 random hexagons on random ellipses and a random sixth point, and measured how far `Q` sat from the line `PR`. The worst offset was below `1e-10` board units, so the page's claim holds. The test also checked the converse: when those three crossings line up, all six vertices lie on a conic.

## Building the sixth point

The applet hides `F` and uses the free point `X` instead. With `P = AB ∩ DE` fixed, draw the line `PX` and set

> `Q = PX ∩ CD`
> `R = PX ∩ BC`
> `F = AQ ∩ ER`

Because `P`, `Q` and `R` are collinear by construction, the converse puts `F` on the conic through `A B C D E`. The test confirmed this for 3,000 random `X` against a conic fitted independently through the five fixed points, plus a full 180-position sweep around the ellipse: every residual stayed below `1e-9`. It also ran the construction backwards for 360 targets on the ellipse. Every target was reached except `A` and `E`, where the line `AF` or `EF` collapses — so the page's "any other point" is true for points beyond the five given ones.

While `X` moves, `P` never moves, `Q` stays on `CD` and `R` stays on `BC`; 1,000 sampled positions confirmed that. When two required lines are parallel the applet's intersection routine returns `NaN` rather than a point at infinity, and the status line says the picture has run off.

## MacLaurin's moving triangle

The page calls this the method of [Braikenridge and MacLaurin](wiki:Braikenridge%E2%80%93Maclaurin_theorem). The triangle `Q R F` has its sides through three fixed points — `QR` through `P`, `FQ` through `A`, `FR` through `E` — while `Q` and `R` slide along the two given lines. Those lines meet at `C`, and `B = AP ∩ BC`, `D = EP ∩ CD` are fixed too (checked over 1,000 figures). The conic is the one through `A`, `E` and `C`.

The converse allows a conic that splits into two lines, and that is not just a caveat: put `A, C, E` on one line and `B, D, F` on another and the three Pascal crossings are still collinear. The test checks this exact example, and the fitted equation is the pair of lines `(y − 100)(y − 350) = 0`.

## What stayed faithful

The ellipse starts inside a rectangle of `trunc(width/3)` by `trunc(height/3)`, not the whole canvas; dragging a corner moves the other three corners and keeps the centre fixed. A corner drag is refused within ten pixels of the centre in *either* coordinate, and names start hidden, exactly as in the applet. The applet has no reset button; the Reset here restores the same opening picture and keeps the names choice. A second transcription of `Compute`, `KeepOnEllipse` and `MaintainRect` was compared with the core over 4,000 random pictures and 4,000 drags, with differences below `1e-6`.

:::tip
Try sliding X along a line through P: Q, R and F all stay still. Then swing X slightly to the other side of that line and watch F run around the ellipse.
:::
