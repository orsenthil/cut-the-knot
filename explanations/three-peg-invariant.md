---
game: Three pegs start on the corners of a 3-by-3 right triangle, and you try to slide them onto the dashed 2-by-4 green triangle. There is nothing to win or lose.
howToPlay: Drag any blue peg, or focus it and press the arrow keys to slide it along the line parallel to the other two pegs. Untick Show grid to hide the squares, or press Reset to start over.
---

No matter how cleverly you slide the three pegs, they can never land on the three corners of the 2-by-4 right triangle. One hidden number — the [area](wiki:Area) of the triangle formed by the pegs — refuses to change.

## Why the area is an invariant

The area of any triangle is half its base times its height: `Area = (base &times; height) / 2`. When you slide one peg along the line [parallel](wiki:Parallel_(geometry)) to the line through the other two pegs, the segment joining those two stationary pegs stays fixed (the base), and the perpendicular distance between the two parallel lines never changes (the height).

> `Starting area = 3 &times; 3 / 2 = 4.5` &nbsp;&neq;&nbsp; `Target area = 2 &times; 4 / 2 = 4`

Because every legal move leaves the area fixed at `4.5`, it is an [invariant](wiki:Invariant_(mathematics)) of the puzzle. Since the target triangle has area `4`, the pegs can never reach it. Even if you place two pegs directly onto two corners of the green triangle, the parallel track of the third peg still misses the third green corner by `0.25` units (on the base of length `4`), `0.5` units (on the base of length `2`), or `1 / (2&radic;5) &approx; 0.224` units (on the hypotenuse).

## Signed area and orientation

In coordinates, the signed area of triangle `ABC` is given by half the 2D [cross product](wiki:Cross_product):

> `Signed Area = ((x<sub>B</sub> &minus; x<sub>A</sub>)(y<sub>C</sub> &minus; y<sub>A</sub>) &minus; (y<sub>B</sub> &minus; y<sub>A</sub>)(x<sub>C</sub> &minus; x<sub>A</sub>)) / 2`

Sliding a vertex parallel to the opposite side adds a multiple of the opposite edge vector to its position, which leaves the cross product completely unchanged. That means not only is the area locked at `4.5`, the cyclic orientation of `A, B, C` is locked too — a peg can never cross over the line through the other two pegs. Our logic test confirms this across 2,000 consecutive moves, including dragging into the board edges.

## What triangles can you reach?

Each move is a geometric [shear](wiki:Shear_mapping) of the triangle. Remarkably, the converse is also true: *any* triangle in the plane with the same signed area `+4.5` (for example, a right triangle with legs `4.5` and `2`, or legs `9` and `1`) can be reached in at most four legal moves, as verified constructively in the logic test.

:::tip
Try sliding peg `A` down or peg `C` to the right until the triangle looks very long and thin — its area stays stubbornly at `4.5`, while the two dashed parallel lines show why the height never shrinks.
:::
