---
game: Two dots sit on an oval and lines just touch the oval at each dot. When those lines meet, watch the two angles at their meeting point.
howToPlay: Drag A or B around the oval, or drag a corner of the dotted box to change its shape. Press Check the angles to test them, and Show hint to reveal a second oval.
---

Put two dots `A` and `B` on an [ellipse](wiki:Ellipse) with [foci](wiki:Focus_(geometry)) `E` and `F`. Each dot has a [tangent](wiki:Tangent) that just touches the ellipse there, and the two tangent lines meet in a point `S`. The surprise is that the [angles](wiki:Angle) at `S` match in a crosswise way: angle `ASE` equals angle `BSF`. Press Show statement to mark those two angles with two ticks each, and Check the angles to read their sizes.

## The same holds with the foci swapped

Angle `ASE` is the angle at `S` between the lines to `A` and to `E`, and angle `BSF` is the angle at `S` between the lines to `B` and to `F`. The other crosswise pair matches too: angle `ASF` equals angle `BSE`. So each tangent line is equally inclined to the two focal lines, just paired the other way round. Drag `A` and `B` anywhere round the ellipse and the two pairs stay equal.

## A second ellipse through S, with the same foci

Press Show hint and a second, larger ellipse appears. It is [confocal](wiki:Confocal) with the first: same centre, same foci `E` and `F`, and it passes through `S`. Every point of an ellipse is the same total distance from the two foci, so with `c` the distance from the centre to each focus, this outer ellipse has semi-major axis `s = (|SE| + |SF|) / 2` along the focal axis and semi-minor axis `sqrt(s&sup2; &minus; c&sup2;)`. Here `c&sup2; = |a&sup2; &minus; b&sup2;|` for semi-axes `a` and `b`. Because `S` is outside the inner ellipse, this larger ellipse is genuinely bigger, and its major axis lies along the same line as the foci.

## Reflecting in the outer tangent

The green line is the tangent to the outer ellipse at `S`. Reflecting one line in it gives another line through `S`, and reflection keeps the angle between a pair of lines. For the outer ellipse, reflecting the line `SE` in its tangent gives the line `SF`: that is the familiar fact that a ray from one focus bounces off the ellipse towards the other focus. The same reflection sends the line `SA` to the line `SB`. A line that touches one ellipse of a confocal family, reflected in another ellipse of the same family, still touches the first ellipse — and the reflected line through `S` that touches the inner ellipse is exactly `SB`. So the pair `SA, SE` reflects to the pair `SB, SF`, and equal angles go to equal angles: `ASE = BSF`. The hint marks this with three ticks: the tangent ray on the `A` side makes the same angle with `SA` as the opposite ray makes with `SB`.

## When there is no S at all

The equality needs the two tangents to meet in a single point. If `A` and `B` are opposite ends of a diameter of the ellipse, their tangents are parallel and distinct, so there is no `S` and nothing to compare — drag a dot away from the opposite position and `S` comes back from far away. If `A` and `B` coincide, the two tangents are the same line and every point of it is a meeting point. And when the ellipse is a circle, `E` and `F` merge at the centre and the outer ellipse is a circle through `S`; the equality is then the symmetry of the two tangents from `S`.

:::tip
Drag B slowly towards the point opposite A and watch S run off to a great distance, then vanish when the tangents turn parallel. Drag a corner of the dotted box to make the ellipse tall, and watch E and F move onto the vertical axis.
:::
