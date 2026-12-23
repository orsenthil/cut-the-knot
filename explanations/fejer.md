---
game: A small triangle sits in a big one, and you try to make the way round it short; there is nothing to win or lose.
howToPlay: Drag the blue dots P, Q and R along the sides until the red path is straight. Drag A, B or C to change the big triangle.
---

In 1775 Fagnano asked which triangle with a corner on each side of an [acute triangle](wiki:Acute_and_obtuse_triangles) is shortest to walk round. This picture is L. Fej&eacute;r&rsquo;s answer, which needs only two mirrors.

## Two mirrors straighten the walk

[Reflect](wiki:Reflection_(mathematics)) `P` in `CA` to get `P&prime;` and in `AB` to get `P&Prime;`. A mirror keeps lengths, so `PQ = P&prime;Q` and `RP = RP&Prime;`:

> `PQ + QR + RP = P&prime;Q + QR + RP&Prime; &ge; P&prime;P&Prime;`

So, for a fixed `P`, the best `Q` and `R` are where the straight line `P&prime;P&Prime;` crosses the two sides. There the triangle behaves like light between mirrors: its two sides at `Q` make equal angles with `CA`, and the same at `R`.

## Then choose P

The mirrors give `AP&prime; = AP = AP&Prime;`, and the angle `P&prime;AP&Prime;` is always `2A`, wherever `P` is. So `P&prime;P&Prime; = 2 &middot; AP &middot; sin A`. It is shortest when `AP` is shortest, which means `AP` is the [altitude](wiki:Altitude_(triangle)) from `A`. The same argument starting at `B` or `C` shows that `Q` and `R` are altitude feet too. The answer is the [orthic triangle](wiki:Orthic_triangle). Tick Hint to see the altitudes.

## When a corner is not acute

If `ABC` has a right or obtuse angle, no triangle with three different corners on the three sides is shortest. Their lengths can come as close as you like to twice the shortest altitude, but never reach it. In an obtuse triangle two of the altitude feet also fall outside their sides.

The dots may slide past a corner, along the line of the side, as in the original applet. The equation above still holds there, but `PQR` is no longer inside `ABC`. The program that tests this page checked these statements on a grid of acute, right and obtuse triangles.

:::tip
Try this: tick Hint, put `P` at the foot of the altitude from `A`, then move `Q` and `R` until the red path is straight. Where do they stop?
:::
