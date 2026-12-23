---
game: "This picture shows a hidden rule about an oval: where the two touching lines meet, the join from each of the two special dots inside makes two equal angles; there is nothing to win or lose."
howToPlay: Drag the two large dots around the oval, or drag a corner dot to change its shape. Focus any dot and use the arrow keys (Shift for bigger steps), and use the buttons to show names, the equal-angle marks, or the extra hint lines.
---

Let `A` and `B` be two points on an [ellipse](wiki:Ellipse) with foci `E` and `F`, and let the tangents at `A` and `B` meet in `S`. Then the smaller angles `AES` and `SEB` are equal, and so are `AFS` and `SFB` at the other focus. The equal angles are the smaller angles between the rays, in the sense used below.

## When the touching lines meet

For an ellipse `(x&minus;h)&sup2;/a&sup2; + (y&minus;k)&sup2;/b&sup2; = 1` with centre `(h, k)`, the [tangent](wiki:Tangent) at a point `A` is `(x&minus;h)(x<sub>A</sub>&minus;h)/a&sup2; + (y&minus;k)(y<sub>A</sub>&minus;k)/b&sup2; = 1`. The two tangents have a meeting point `S` only in the ordinary case. This holds only when they are neither the same line nor parallel lines: if `A` and `B` come together they share one tangent, and if `B` is the point exactly opposite `A` through the centre, the two tangents are parallel and never meet. Drag the dots into either position and there is no `S` to join to the foci.

## Reflect one focus in each touching line

Turn on *Show hint*. Reflect `F` in the tangent at `A` to get `M`, and in the tangent at `B` to get `N` — a [reflection](wiki:Reflection_(mathematics)) in a line. A ray from one focus bounces off the ellipse toward the other, so the touching line at `A` bisects the outside angle there; as a consequence, `M` lands on the ray from `E` through `A`, beyond `A`, and `N` lands on the ray from `E` through `B`, beyond `B`. Merely being on the same line would not be enough for the next step: the order `E&ndash;A&ndash;M` and `E&ndash;B&ndash;N` is what lets lengths add.

By the defining property of the ellipse, `EA + FA = EB + FB`, and both sums equal twice the longer half-axis. Reflection fixes every point of the mirror line, so `AM = AF` and `BN = BF`. Hence

> `EM = EA + AM = EA + FA = EB + FB = EB + BN = EN`.

So `M` and `N` lie on the [circle](wiki:Circle) centred at `E` drawn in green, and triangle `MEN` is isosceles.

## Why S is on the bisector line

The tangent at `A` is the [perpendicular bisector](wiki:Perpendicular_bisector) of `FM`, because reflecting `F` to `M` swaps the endpoints of that segment across the line. Likewise, the tangent at `B` is the perpendicular bisector of `FN`. Their meeting point `S` is therefore equidistant from `M`, `N` and `F`: it is the circumcentre of triangle `MFN` and lies on the perpendicular bisector of `MN`.

In the isosceles triangle `MEN`, the perpendicular bisector of the base `MN` passes through `E` and is the [angle bisector](wiki:Angle_bisector) line of angle `MEN`. Since the rays `EM` and `EN` are the rays `EA` and `EB`, that is the bisector line of angle `AEB`, and `S` lies on it. Reflecting `E` instead of `F` gives the same result at `F`: angles `AFS` and `SFB` are equal. If the ellipse is a circle, the two foci merge at the centre and the two statements become one.

One refinement matters. The line through a focus and `S` is always a bisector line, but the ray from the focus to `S` is not always the ray inside the angle. When `S` falls on the far side of `E` from the midpoint of `MN`, the ray `ES` continues the interior bisector backward, past `E`; the two equal smaller angles are then the supplements of the interior halves, and together they add to `360&deg; &minus; angle AEB` instead of `angle AEB`. The purple arcs still mark two equal angles — they just overlap outside the wedge in that case. The same refinement applies at `F`, with `E` reflected in the two tangents in place of `F`.

:::tip
Turn on *Show hint* and drag `B` slowly toward the point opposite `A`: `S` races away, and at the exact opposite point the two touching lines are parallel and `S` vanishes. Nudge `B` the other way and `S` comes back from the opposite side.
:::
