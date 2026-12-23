---
game: Drag the three corners of a triangle to change its shape.
howToPlay: Drag A, B or C with a mouse or finger, or focus a corner and use the arrow keys. Try the buttons to show names and the joining lines, then press Check the claims.
---

Build an [equilateral triangle](wiki:Equilateral_triangle) outward on each side of a triangle, and compare areas. The three outer triangles always outweigh the middle one by a wide margin — and the margin can be seen, piece by piece, inside the picture.

## Squares against area

Call the side lengths `a`, `b` and `c` and the [area](wiki:Area) of the triangle `S`. However the triangle is shaped, Weitzenböck's inequality holds:

> `a² + b² + c² ≥ 4√3 · S`

Multiply through by `√3/4` and it says the same thing in areas. If `S_k` means the area of an equilateral triangle with side `k`, then `S_a + S_b + S_c ≥ 3S`: the three outer triangles together are at least three times as big as the triangle they were built on. Equality holds exactly for the equilateral triangle, where every term matches.

## The Fermat point

Join each corner to the new point across the opposite side: A to A′, B to B′, C to C′. When every angle of the triangle is less than 120°, the three lines meet at one point, the [Fermat point](wiki:Fermat%27s_point) F. From F each side is seen under exactly 120°, and F is also the point that makes `XA + XB + XC` as small as possible over all points X; no rival point anywhere in the plane gives a shorter total.

When an angle reaches 120° or more, the Fermat point is that wide corner itself. Drag a corner until its angle passes 120° and watch F settle onto it and stay there.

## An exact area identity

Let `x`, `y` and `z` be the distances from F to A, B and C. For an interior Fermat point the inequality above is really an identity:

> `S_a + S_b + S_c = 3S + S_|x−y| + S_|y−z| + S_|z−x|`

Each outer triangle is tiled by three copies of the piece of the middle triangle on that side, plus one small equilateral triangle whose side is the difference of the two relevant distances. Adding the three tilings counts the middle area three times and leaves those three small triangles.

More is true: `|x−y| ≥ |a−b|`, `|y−z| ≥ |b−c|` and `|z−x| ≥ |c−a|`. Replacing each Fermat difference by the matching side difference gives the stronger [Hadwiger–Finsler inequality](wiki:Hadwiger%E2%80%93Finsler_inequality):

> `a² + b² + c² ≥ 4√3 · S + (a−b)² + (b−c)² + (c−a)²`

Dropping the extra squares recovers Weitzenböck's inequality, and equality in it forces `a = b = c`.

## When a corner gets too wide

The identity in that form belongs to an interior Fermat point. At a wide corner it becomes an inequality: if the angle at C is 120° or more, then F is C, the distances are `x = b`, `y = a`, `z = 0`, and

> `S_a + S_b + S_c ≥ 3S + S_|a−b| + S_a + S_b`.

In particular the equilateral triangle on the longest side alone is at least `3S`. The [triangle inequality](wiki:Triangle_inequality) gives `a ≥ |b−c|` and `b ≥ |c−a|`, so Hadwiger–Finsler still follows, and Weitzenböck's inequality holds in every case.

:::tip
Try to make the two numbers in the status line agree. The closer the triangle is to equilateral, the closer they get — and only the equilateral triangle makes them equal.
:::
