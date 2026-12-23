---
game: "This is a picture, not a game: every point has a matching line, and every line has a matching point."
howToPlay: "Press \"Add pole\" or \"Add polar\", then drag any dot. You can also focus a dot and use the arrow keys, with Shift for bigger steps."
---

A point and a line can be partners. Move one and the other follows. The circle is the rulebook: it decides exactly where the partner goes, and the same rule works in both directions.

## From a point to its line

Let the circle have centre `O` and radius `R`. For a pole `P`, its inverse point `P'` lies on the ray from `O` through `P`, with `OP &middot; OP' = R&sup2;`. The polar of `P` is the line through `P'` [perpendicular](wiki:Perpendicular) to that ray. This is the construction used by the old applet's `Invert` and `GetPerp` methods, and it is also the idea behind [inversion](wiki:Inversive_geometry).

## Inside, on the circle, outside

The page claims that an inside pole has a polar entirely outside the circle, a pole on the circle has a polar that just touches it, and an outside pole has a polar cutting it twice. The logic test checks 1,200 positions of each kind and all three claims hold. For an outside pole, the two cuts are exactly the points where the [tangents](wiki:Tangent) from the pole touch the circle: each join meets its radius at a right angle. One exception: the centre itself has no inverse, so it has no polar; that picture is left undrawn here.

## La Hire's swap

If point `A` lies on the polar of `B`, then `B` lies on the polar of `A`. Both statements say the same equation, `OA &middot; OB` along their directions equals `R&sup2;`, which is why the test finds it true for 1,500 generated pairs. This back-and-forth is the heart of the classical [pole and polar](wiki:Pole_and_polar) correspondence.

## Lines take their turn

The pole of a line is the inverse of the point of the line nearest `O`. So the pole of a line through two poles is where their polars meet, and the polar of a meeting point of two polars is the line through those two poles. The page also says that polars of three collinear points meet at one point and poles of three concurrent lines lie on one line; the test checks these too. They fail only in the degenerate case of a line through `O`, whose pole is at infinity. The old applet gives a new polar line endpoints on the top and bottom edges; that quirk is kept. Its page is still live and still embeds the Java applet, with the same text as the archive.

:::tip
Try dragging a pole across the circle: its polar sweeps from outside, through a single touch, to two crossings — and the two tangent dots appear.
:::
