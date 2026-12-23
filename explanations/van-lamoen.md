---
game: "Two squares share one corner of a triangle. Watch the two coloured dots: they move when you change the angle, but they always stay on one straight line with that shared corner."
howToPlay: Drag A, B or C with a mouse or finger, or focus a point and use the arrow keys. Move the angle slider, then press Show line and Extra lines to see why the three points line up, and Check the claims to test it.
---

Build a square on each of two sides of a triangle, both squares sharing the corner `C`. The dot halfway between two far corners of the squares never moves when `C` moves. Now slide the angle away from 45°: that one dot splits into two dots, `M_l` and `M_u`, in different places — but the three points `C`, `M_l` and `M_u` still lie on a single straight line.

## Two squares and a fixed dot

On side `BC` the square is `B-A_b-A_c-C`; on side `CA` the square is `C-B_c-B_a-A`. Each far corner is made by a quarter [rotation](wiki:Rotation_(mathematics)): `A_b` is `C` turned a quarter turn about `B`, and `B_a` is `C` turned the opposite way about `A`. Call that quarter turn `R` (clockwise as drawn). Then `A_b = B + R(C − B)` and `B_a = A + R(A − C)`, and the part depending on `C` cancels in the midpoint:

> `(A_b + B_a) / 2 = (A + B) / 2 + R(A − B) / 2.`

Only `A` and `B` remain, which is Bottema's theorem: that midpoint is the same wherever `C` goes. It is also the centre of a [square](wiki:Square_(geometry)) built on `AB`, so the triangles `AMB` and `A_cMB_c` at that point `M` are [isosceles triangles](wiki:Isosceles_triangle) with a right angle at `M`.

## One angle, two new points

Let the slider angle be `θ` and write `t = tan θ` for its [tangent](wiki:Tangent). Four points are marked along the square sides: `X_l = B + t(A_b − B)` and `Y_l = A + t(B_a − A)` along two sides from `B` and `A`, and `X_u = A_c + (1/t)(A_b − A_c)` and `Y_u = B_c + (1/t)(B_a − B_c)` along the other two sides. Their midpoints are the two dots:

> `M_l = (A + B) / 2 + (t / 2) R(A − B)`
> `M_u = C + R(A − B) / 2 + (A + B − 2C) / (2t)`

The same two points can be described without the square sides: `M_l` is the apex of the isosceles triangle on base `AB` whose base angles are `θ`, and `M_u` is the apex of the isosceles triangle on base `A_cB_c` whose base angles are `90° − θ`. At `θ = 45°` both descriptions give Bottema's fixed dot, and the two dots on the board merge into one.

## Why the three points line up

Subtract `C` from the two formulas above. Both contain the same two pieces, `(A + B − 2C) / 2` and `R(A − B) / 2`, only scaled:

> `M_l − C = (A + B − 2C) / 2 + (t / 2) R(A − B)`
> `t (M_u − C) = (A + B − 2C) / 2 + (t / 2) R(A − B)`

So `M_l − C = t (M_u − C)` for every position of the points and every finite non-zero `t`. That is why `C`, `M_l` and `M_u` are always on one straight line, with `M_l` exactly `t` times as far from `C` as `M_u` is. Below 45° the blue dot `M_l` sits between `C` and the green dot `M_u`; above 45° the order swaps. The slider only runs from 5° to 85° for a reason: at 0° and 90° the fraction `1/t` above would break down.

One wording needs care: as a *fraction*, `(M_l − C) / (M_u − C) = t` only makes sense when `M_u ≠ C`. If `C` happens to sit exactly on `M_l` (at 45° that is Bottema's fixed dot), then `M_u` is the same point too, and the fraction is 0/0 — while the multiplied-out form `M_l − C = t (M_u − C)` still holds, as 0 = 0.

## Angles you can read off the picture

The lines `X_lY_l` and `X_uY_u` are always parallel, and the angles hide the slider angle in plain sight: the angle at `B` in `M_lBA` and the angle at `C` in `X_lCB` have the same size, `θ`, and `tan(X_lCB) = tan(M_lAB) = t`. On the other side, `tan(X_uCA_c) = tan(M_uA_cB_c) = 1/t`, the tangent of the complementary angle `90° − θ`. Pairing each angle with its complement in this way is the friendship of the title: two constructions, made with `θ` and with `90° − θ`, always land on the one line through `C`. These angle statements are about genuine angles, so they need the points that define them to be distinct — if `A` and `B` are dragged together there is no angle at `A` to measure, though the line-up of the three points survives.

:::tip
Try 20°, then 70°. The two dots swap which side of `C` they favour, and at exactly 45° they coincide. Then drag `C` far away: the squares swing round, but the line through the three points only pivots about `C` — it does not break.
:::
