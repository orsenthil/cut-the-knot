---
game: "This is a picture, not a game: two rectangles always cover the same amount of space, even when one is tall and thin and the other is short and wide."
howToPlay: Drag the four dots sideways along the bottom, or focus a dot and use the left and right arrow keys. Tick &ldquo;Colorful&rdquo; or &ldquo;Show hint&rdquo; to see the pieces that match.
---

Drag the bottom dots and each [rectangle](wiki:Rectangle) changes shape, but they always share the same area: when a bottom gets wider, its top drops to match. Cutting two corner pieces off each rectangle leaves a middle piece — and the surprising part is how closely those pieces match.

## The four corner triangles match

Call the side lengths of the rectangles `a` by `b` and `c` by `d`, writing the shorter side first each time, so `a &le; b` and `c &le; d`. Equal areas mean

> `a &times; b = c &times; d`

From this it follows that `a &le; d` and `c &le; b`: if `a` were longer than `d`, then `a` and `b` would both exceed `c` and `d`, making the first area bigger than the second. The inequalities are strict unless both rectangles are the same square, when `a = b = c = d`.

That is exactly what the cuts need. Along a long side of the first rectangle, measure off `c` — the other rectangle's short side — and join it to the opposite corner. Do the same at the far corner, and repeat with `a` and `d` swapped on the second rectangle. Because `c &le; b` and `a &le; d`, each measured point lands on the side itself, not past its end. Every corner piece is a [right triangle](wiki:Right_triangle) with legs `a` and `c`, so all four triangles are congruent, each with hypotenuse `&radic;(a&sup2; + c&sup2;)`. Tick &ldquo;Show hint&rdquo; and matching sides carry matching tick marks.

These statements need rectangles with positive width. If the two dots of one rectangle meet, its width is zero and no rectangle of the shared area has that width — the height would have to run away to infinity.

## The middle pieces share a slanted side

Remove the two corner triangles from a rectangle and the piece left behind is a [parallelogram](wiki:Parallelogram): the two measured points sit the same distance along opposite sides, so the joins are parallel and equal. Its slanted sides are the cuts themselves, each a hypotenuse of length `&radic;(a&sup2; + c&sup2;)` — the same in both rectangles. That slanted cut is the common base. It is not the leftover top or bottom edge, whose lengths `b &minus; c` and `d &minus; a` are usually different.

Each middle piece has area:

> `shared area &minus; a &times; c`

the shared area less the two triangles, each of area `a &times; c / 2`. So the two parallelograms have a common base and equal areas, which means the perpendicular distance between their slanted sides is also common — the dashed drops in &ldquo;Show hint&rdquo; measure that distance in each rectangle and come out equal.

One limiting case flattens the middle piece: when both rectangles are the same square, the middle area is `shared area &minus; a&sup2; = 0` and the piece shrinks to the diagonal, leaving just the two half-square triangles.

## Equal area is enough

Now the rectangles can be taken apart the same way. Their four corner triangles already match piece for piece. The two middle parallelograms have the same base and the same distance between the sides parallel to that base, so sliding along the base turns one into the other without changing its area — a staircase of small shifts carries one across to the other. Shapes that can be cut into finitely many pieces and reassembled into each other are [equidecomposable](wiki:Equidecomposition), and the triangles plus the middle pieces show that any two rectangles of equal area are equidecomposable.

This is an economical route to a general fact: the [Wallace–Bolyai–Gerwien theorem](wiki:Wallace%E2%80%93Bolyai%E2%80%93Gerwien_theorem) says any two polygons of equal area are equidecomposable, with no shared base or matched triangles needed. Here the extra structure — one common area split into the same two short sides — is what makes the matching pieces line up so neatly.

:::tip
Try this: drag one rectangle tall and thin and the other short and wide, tick &ldquo;Show hint&rdquo;, and compare the two dashed drops. Then drag both rectangles towards the same square and watch the middle piece flatten to a diagonal.
:::
