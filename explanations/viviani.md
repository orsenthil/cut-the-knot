---
game: Add up how far point P is from the three sides of a triangle; inside the triangle the total never changes.
howToPlay: Drag P, or focus it and use the arrow keys. Tick Statement to see a shifted copy of the triangle, and Hint to mark two segments that are always equal.
---

As P moves, the three red lengths trade size with each other, yet while P stays inside the triangle their total never changes at all: it is always the height of the triangle. At a corner, two of the lengths are zero and the third is that height itself.

## Three distances, one altitude

Call the feet from P to the side lines BC, CA and AB by the names P<sub>a</sub>, P<sub>b</sub> and P<sub>c</sub>. The claim is `h = PP<sub>a</sub> + PP<sub>b</sub> + PP<sub>c</sub>`, where `h` is the length of an [altitude](wiki:Altitude_(triangle)) of the [equilateral triangle](wiki:Equilateral_triangle) ABC; all three altitudes have this same length.

Join P to the corners. While P is not outside the triangle, the three small triangles exactly fill the big one, so their [areas](wiki:Area) add up: `[ABC] = [ABP] + [BCP] + [CAP]`. Let `m` be the side length. Then `[ABC] = mh/2`, and each small triangle has base `m` with height equal to one of the three distances, giving `mh/2 = (m/2)(PP<sub>c</sub> + PP<sub>a</sub> + PP<sub>b</sub>)`. Cancelling `m/2` leaves the claim.

## Outside the triangle, signs matter

The feet lie on the side *lines*, not only on the side segments, so P can be dragged anywhere. Give a distance a sign: positive on the inner side of a side line, negative beyond it. The three signed distances add to `h` for every position of P, inside or out. With ordinary unsigned lengths, though, the total equals `h` **only while P is inside the triangle or on a side**. Outside, a signed distance that should count negatively is counted positively instead, so the ordinary total is larger than `h` — by twice as much as P has crossed beyond a side line, for each line crossed. Drag P outside and watch the total in the status line pass the altitude.

## The shifted copy

Tick *Statement* to see a copy A′B′C′ of the triangle shifted sideways until P lies on B′C′. The line through P parallel to AB meets C′A′ at S and is written PS, a horizontal line in the drawing. Q is the foot from C′ onto PS, and L is the foot from P onto A′C′; L is also the foot from P<sub>b</sub> onto A′C′, because P, P<sub>b</sub> and L lie on one straight line perpendicular to CA and to A′C′. Then

> <code>h = C′Q + PP<sub>c</sub>
> = PL + PP<sub>c</sub>
> = P<sub>b</sub>L + PP<sub>b</sub> + PP<sub>c</sub>
> = PP<sub>a</sub> + PP<sub>b</sub> + PP<sub>c</sub>.</code>

Read the chain from the bottom up. P<sub>b</sub>L is the perpendicular distance between the parallel lines CA and A′C′, while PP<sub>a</sub> is the perpendicular distance between BC and B′C′, the parallel line through P. The same sideways shift separates both pairs of lines by the same perpendicular distance, so `P<sub>b</sub>L = PP<sub>a</sub>` — the green pair the hint makes thick. While P is inside, P<sub>b</sub> lies between P and L, so `PL = PP<sub>b</sub> + P<sub>b</sub>L`. Also `PL = C′Q`: in the right-angled triangle C′PL the segment PL is `C′P·sin 60°`, and C′Q is the vertical drop of that same segment C′P along B′C′, which makes 60° with the horizontal, again `C′P·sin 60°`. Finally C′Q is the piece of the altitude from the top line down to P, and PP<sub>c</sub> is the remaining piece from P down to AB; together they fill the altitude `h`.

## Other polygons

The area argument travels well. For a [convex](wiki:Convex_polygon) polygon whose sides all have length `m`, joining an interior point P to the corners splits the area into pieces of area `m·d/2`, one for each side distance `d`; hence the distances add to `2·area/m`, whatever P is chosen. This holds only for a convex shape with P inside it: for a dented shape the pieces can overlap and ordinary distances need not add to a constant.

Something similar holds for a convex [equiangular polygon](wiki:Equiangular_polygon), where every angle is the same. The side directions turn steadily around the shape, the signed distances always add to a constant, and inside the polygon those are the ordinary distances. The constant is not a single altitude in general: for a rectangle it is width plus height, and for a regular polygon it is the side count times the distance from the centre to a side.

:::tip
Try this: drag P onto a side, then step just outside it, and watch the total jump above the altitude. Then tick *Hint* — the green pair P<sub>b</sub>L and PP<sub>a</sub> stays equal even out there, although their sum with the other distance is no longer `h`.
:::
