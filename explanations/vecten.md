---
game: A triangle has a square built on each side. There is nothing to win or lose &mdash; just spot what stays true while you move it.
howToPlay: Drag the three corner dots. Pick Property 1 to 4 to highlight its lines, and use the Rotate slider to turn a copy of the figure.
---

Build a [square](wiki:Square_(geometry)) outward on each side of a [triangle](wiki:Triangle). Join the corners of the triangle to the squares' outer corners. Five things happen, for every (non-degenerate) triangle, however lopsided: some of the joins are equal and perpendicular, some meet on an altitude, some are bisected, three lines meet in one point, and the centre triangle is tied to the corners by equal perpendicular segments. One idea &mdash; a quarter turn &mdash; explains almost all of it.

## Naming the outer corners

On side `BC` the square's outer corners are `A_c` (next to `C`) and `A_b` (next to `B`), so the square reads `B C A_c A_b`. On `CA` they are `B_c` and `B_a`; on `AB` they are `C_b` and `C_a`. The subscript tells you which neighbouring corner the point sits next to. Let `T_a`, `T_b`, `T_c` be the centres of the squares on `BC`, `CA`, `AB`. Write `J` for the quarter turn that carries a directed side to the outward offset of its square: for example `A_b = B + J(C &minus; B)`, and likewise round the triangle. Then `T_a = (B + C)/2 + J(C &minus; B)/2`, and cyclically.

## A turn of a quarter circle

Turn the whole picture about `B` by a quarter turn in the outward direction. The point `C` lands exactly on `A_b` (that is how the square on `BC` was built), and `C_b` lands on `A`. So the segment `C C_b` is carried onto the segment `A_b A`: the two joins `A A_b` and `C C_b` have the same length and are [perpendicular](wiki:Perpendicular). The same turn at each corner gives the other two pairs. This is a [rotation](wiki:Rotation_(mathematics)) carrying one segment onto another, the usual way to prove such a pair equal and perpendicular.

The same `J` algebra shows that `A A_b` and `B B_a` meet at a point `P` with `(P &minus; C) &middot; (B &minus; A) = 0` &mdash; that is, `P` lies on the `C`-altitude, the line through `C` perpendicular to `AB`. It is a statement about the altitude *line*: for an obtuse triangle the foot of the altitude falls outside the side `AB`, and `P` can be outside the triangle too, but it is still on that line.

## The line through S_b

Let `S_b` be where `A A_b` and `C C_b` meet, and define `S_a` and `S_c` from the other two subscript pairs. Look at the quadrilateral `A C_a C_b S_b`. Its angle at `C_a` is a corner of the square on `AB`, so it is 90&deg;; its angle at `S_b` is 90&deg; too, because the two joins through `S_b` are perpendicular. So the four points lie on one circle &mdash; they form a [cyclic quadrilateral](wiki:Cyclic_quadrilateral) with diameter `A C_b`. Angles subtending the chord `A C_a` at `C_b` and at `S_b` are equal or supplementary; at `C_b` the angle is 45&deg;, half the square's corner, cut by its diagonal. The same argument at the other end puts `S_b` on the line `A_c C_a` as well. The upshot: that line passes through `S_b` and is at 45&deg; to both of the perpendicular lines through `S_b`, so it bisects a pair of (vertical) angles there &mdash; an [angle bisector](wiki:Angle_bisector) of one pair, and of the opposite pair. One caution about rays: the single ray angle `&ang;A S_b C_a` is 45&deg; for some triangles and its supplement 135&deg; for others, according to which side of `A C_a` the point `S_b` falls; what never changes is the 45&deg; between the *lines*.

## Centres, one meeting point, and lengths

The lines `A S_a`, `B S_b` and `C S_c` all pass through one point, and each goes through a square's centre: `A S_a` through `T_a`, `B S_b` through `T_b`, `C S_c` through `T_c`. In `J` coordinates this is a substitution: writing the `S` points and the centres from the formulas above, `T_a` is on the line from `A` to `S_a`, and the three lines share a point. There is one right-angled exception to the wording: if the angle at `B` is exactly 90&deg;, then `S_b` is `B` itself, so &ldquo;the line `B S_b`&rdquo; has no meaning; read it as the line through `B` and `T_b`, and the concurrency still holds. The same happens at the other corners for right angles there.

For the centres, the `J` formulas give `T_b T_c` as a quarter turn of `A T_a` (up to sign): a short expansion of `T_b &minus; T_c` and `T_a &minus; A` from the expressions for the centres shows `T_b &minus; T_c = &minus;J(T_a &minus; A)`. So `A T_a` and `T_b T_c` are equal and perpendicular, and cyclically for the other two pairs.

Finally, lengths. The join `A_c B_c` near corner `C` is `J(2C &minus; A &minus; B)` as a vector, so its squared length is `|2C &minus; A &minus; B|^2`; the other two joins near `A` and `B` are similar. Adding the three squares and expanding,

> `A_c B_c^2 + B_a C_a^2 + A_b C_b^2 = 3(AB^2 + BC^2 + CA^2)`.

The left side counts the three short joins between neighbouring squares, the right side three times the sum of the squared sides &mdash; a [Pythagorean](wiki:Pythagorean_theorem) flavour, though the proof is just expanding squares of vectors.

:::tip
Try Property 2 with the Rotate slider at 90&deg;: the turned copy lands exactly on the other pair of points, which is the quarter-turn proof made visible. Then drag a corner until the triangle is obtuse and watch Property 1's meeting point stay on the altitude line, outside the triangle.
:::
