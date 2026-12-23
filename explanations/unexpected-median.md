---
game: "Two touching circles hide a surprise: two pieces of a line turn out to be exactly the same length."
howToPlay: Drag A or P with a mouse or finger, or focus one and use the arrow keys. Tick the boxes to show names, equal pieces, starting facts or a hint, and press Check the claim to measure the pieces.
---

Two circles touch at `A`. The big one has diameter `AB` and the small one, inside it, has diameter `AE`, where `E` cuts `AB` so that `AE` is two thirds of `AB`. Take any point `P` on the small circle. The line `AP` meets the big circle again at `C`, and the line `BC` meets `OP` — `O` is the centre of the big circle — at `D`. However you move `P`, the last two pieces come out the same length: `BC = CD`.

## One circle scaled into the other

The two circles touch at `A` and one lies inside the other, so a [homothety](wiki:Homothety) centred at `A` sends the small circle onto the big one. Because `AE` is two thirds of `AB`, the scaling factor is `3/2`. It sends `P` to `C` and `E` to `B`, so `AC = (3/2)·AP`. In other words `P` cuts `AC` in the ratio `AP : PC = 2 : 1`, and the segment `EP` is scaled onto `BC`, which makes them parallel. This holds only when the small circle really lies inside the big one, tangent internally at `A` — that is, when `P` is on the same side of the common tangent at `A` as `B`.

## Two right angles

An angle standing on a diameter is a right angle, by [Thales' theorem](wiki:Thales%27_theorem). Since `AB` is a diameter of the big circle, `angle ACB = 90°`. Since `AE` is a diameter of the small circle, `angle APE = 90°` as well. Both `BC` and `EP` are perpendicular to the same line `APC`, which is another way to see that `BC ∥ EP`.

## The median that gives the game away

`O` is the midpoint of `AB`, so the segment `DO` is a [median](wiki:Median_(geometry)) of triangle `ABD`. Now look at the parallel lines `EP` and `BD` cut by the two sides of angle `BOD`. Along `OB` the point `E` sits one third of the way from `O`, since `OE` is half the small radius while `OB` is three halves of it. The similar triangles along those sides therefore give

> `OP / OD = OE / OB = 1/3`, &nbsp;equivalently&nbsp; `OP / PD = 1/2`.

That is exactly where a median is cut by the [centroid](wiki:Centroid), the meeting point of the three medians, so `P` is the centroid of triangle `ABD`. The median from `A` also passes through the centroid, and it meets `BD` at its midpoint. But the median from `A` is the line `AP`, and it meets `BD` at `C`. So `C` is the midpoint of `BD`, and `BC = CD`, as claimed.

## Where the claim stops

Drag `P` across the tangent at `A` to the far side from `B` and the equal lengths go away: the small circle is no longer inside the big one, `E` is no longer the far end of a diameter through `A`, and `BC` and `CD` come out different. The boundary cases collapse too — at `A` itself there is no circle to speak of, with `P` on the tangent line no finite circle fits, and with `P` on the line `AB` the point `C` lands on `B` and `D` is undefined. Inside the intended configuration everything is consistent, and [Menelaus' theorem](wiki:Menelaus%27_theorem) applied to triangle `ABC` with transversal `O–P–D` gives the same ratios in one line: `(AO/OB)·(BD/DC)·(CP/PA) = 1·2·(1/2) = 1`.

:::tip
Try dragging `P` very close to `E`: both pieces shrink towards nothing, but they stay equal. Then drag `P` to the far side of `A` and watch the claim break.
:::
