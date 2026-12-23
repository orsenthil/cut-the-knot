---
game: A triangle grows rings of squares around it, and the gaps between the squares hide surprising matches.
howToPlay: Drag A, B or C, or drag the triangle itself, or focus a corner and use the arrow keys. Change the number of layers and tick the guides to see what stays the same.
---

Start with any triangle `ABC`. Build a [square](wiki:Square) outward on each side. Join the outer corners of two neighbouring squares and build a new square on that join. Keep going: each new ring, or wreath, has three squares with a gap shape between each neighbouring pair. Drag the corners and the whole picture follows — and several exact matches survive every drag.

## The first gaps are triangles as big as ABC

Between two first-ring squares sits a flank triangle, with a corner of `ABC` at its tip. Each flank has exactly the same [area](wiki:Area) as `ABC` itself. Look at the flank at `B`: its two sides along the squares are just `BA` and `BC` turned through a quarter turn, and the angle between them is `180&deg; &minus; B`. A triangle with sides `BA`, `BC` and included angle `&theta;` has area `&frac12;&middot;BA&middot;BC&middot;sin&theta;`, and `sin(180&deg; &minus; B) = sin B`, so the flank and `ABC` come out equal however scalene the triangle is.

## Later gaps are trapezoids — and the squares do not match

From the second ring on, the gap between two neighbouring squares is a [trapezoid](wiki:Trapezoid): one pair of its sides is parallel, namely the far side of the square below the gap and the join of the outer corners above it, both built by the same quarter-turn step. All three trapezoids in a wreath have equal areas. As multiples of the area of `ABC` they run

> `1, 5, 24, 115, 551, 2640, &hellip;`

The `1` is the flank triangles of the first ring (a trapezoid with a corner pinched to a point), and each later trapezoid is a little under five times the one before. That fast growth is why the outer rings soon spill off the board.

The three squares in a wreath are a different story: they do not generally have equal areas, and they are not equal to the trapezoids either. A square's area is the square of its base, and the three bases have different lengths unless the triangle has symmetry. Even for an equilateral triangle of side `100`, where symmetry does make the three second-ring squares equal, each square covers `30,000` while each trapezoid covers only about `21,651` — five times the triangle's own area of about `4,330`. What matches in a wreath is the three trapezoids with each other, nothing else.

## Directions alternate, and midlines copy ABC only sometimes

A square's sides point in just two directions: along its base and across it. In odd-numbered layers the bases are parallel to the sides of `ABC`, so the square sides are parallel or perpendicular to the sides of `ABC`. In even-numbered layers the bases are perpendicular to the [medians](wiki:Median_(geometry)) of `ABC` (the lines from a corner to the midpoint of the opposite side), so the other pair of sides is parallel to the medians.

Each square also has a midline: the line through its centre parallel to its base (the `SDiagonals` cross there). The three midlines of a wreath cut out a small central triangle. In odd layers that triangle is [homothetic](wiki:Homothety) to `ABC` — its sides are parallel to the sides of `ABC`, just scaled up, layer after layer. This holds only when the layer is odd. In even layers the midline triangle has sides perpendicular to the medians instead, and it is in general not homothetic to `ABC`, not even similar to it: for a triangle with angles about `50&deg;, 52&deg;, 77&deg;`, the second-layer midline triangle has angles about `45&deg;, 66&deg;, 69&deg;`. The odd-layer midline triangles are homothetic to each other, but the even ones sit at a different tilt.

## Joining opposite centres: three lines, one point

Take the last two layers. Join the centre of each square in the last layer to the centre of the *opposite* square — the one two steps around — in the layer before. The three van Lamoen lines so formed all pass through a single point, wherever you drag the corners and however many layers you build (two layers at least). Tick `SDiagonals` to see the centres: each square's diagonals cross exactly there, which is how the centres are found.

:::tip
Try this: with 2 layers, tick Midlines and watch the small central triangle. Add a third layer and it suddenly copies ABC again; add a fourth and the copy is gone. Then drag a corner into a long thin shape and check that the three trapezoids still match each other.
:::
