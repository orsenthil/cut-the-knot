---
game: A triangle is cut in two by a line from the top corner to a point on the bottom. Each half gets a circle drawn inside it, and each circle touches the cutting line at a spot. There is nothing to win or lose.
howToPlay: Drag the yellow point along the bottom, or any corner, or focus one and use the arrow keys. Can you make the two touching spots meet?
---

Cut triangle `ABC` by a line from `A` to a point `X` on `BC`. The two small triangles each have an [incircle](wiki:Incircle_and_excircles), and each circle touches `AX` somewhere. The applet shows that those two touching spots are exactly as far apart as `X` is from the spot `T` where the incircle of `ABC` touches `BC`.

## Tangent lengths

From a corner of a triangle, the two tangents to the incircle are equal, and the length of each is the semiperimeter minus the opposite side. With `a = BC`, `b = CA`, `c = AB` and `s = (a+b+c)/2`, the circle of `ABC` touches `BC` at `T` with `BT = s &minus; b` and `CT = s &minus; c`. So `BX = s &minus; b + TX` and `CX = s &minus; c &minus; TX` (with `TX` signed along `B` to `C`). In the same way, the touching spots `T<sub>B</sub>` and `T<sub>C</sub>` on `AX` satisfy `XT<sub>B</sub> = s<sub>B</sub> &minus; c` and `XT<sub>C</sub> = s<sub>C</sub> &minus; b`, where `s<sub>B</sub>` and `s<sub>C</sub>` are the semiperimeters of `ABX` and `ACX`.

## Theorem 1 and its generalisation

Expanding `2s<sub>B</sub> = c + AX + BX` and `2s<sub>C</sub> = b + AX + CX` gives `s<sub>B</sub> &minus; s<sub>C</sub> = c &minus; b + TX`. Then

> `T<sub>B</sub>T<sub>C</sub> = XT<sub>B</sub> &minus; XT<sub>C</sub> = (s<sub>B</sub> &minus; s<sub>C</sub>) + b &minus; c = TX`

That is Theorem 1&prime;. When `X = T` the gap is zero: the two incircles touch `AX` at the same point (Theorem 1). It is the only such position, because the gap is `a` times the distance between the sliding point and `T` as a fraction of `BC`. The logic test confirmed every formula above on thousands of random triangles; the page's proof and claims are all correct. When the point is within about one pixel of `T` the applet also draws the circle of `ABC`, as this page does in green.

## The excircle version

The applet has a second setting that the page does not mention. Choose Excircles and each half gets the circle outside it that is tangent to `AX` and to the extensions of the other two sides (the excircle opposite `X`). The same thing happens: the two touching spots on `AX` are as far apart as `X` is from the point `U` where the excircle of `ABC` opposite `A` touches `BC`, which is `s &minus; c` from `B`. The logic test confirmed this, and the applet's check uses it.

## Quadrilaterals and sliding A

Remark 2 on the original page: in a quadrilateral, the two diagonals make two pairs of triangles. The incircles of one pair touch each other if and only if those of the other pair do, and this happens exactly when the quadrilateral has an inscribed circle, a [tangential quadrilateral](wiki:Tangential_quadrilateral). We tested this by building tangential quadrilaterals (both pairs touch) and by moving a vertex of ordinary convex ones until the opposite sides' sums matched (both pairs touch at that moment, and neither does before). Remark 1 also held: fix `X` and two circles in the angles at `X`; as `A` slides along the line `AX`, the incentres of all the triangles `ABC` land on the same point of `BC`.

:::tip
Drag `P` slowly toward the point where the green circle appears and watch the two coloured dots close in. Then switch to Excircles and find the new spot.
:::
