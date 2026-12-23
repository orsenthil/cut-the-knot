---
game: Place dots and watch a chain bounce between them; there is nothing to win or lose.
howToPlay: "Click the board to place dots, or focus the cursor and press Enter. Choose \"Drag mouse\" and drag the cursor, or use the arrow keys, to try to make the chain end where it began."
---

Put a few dots on the board. Starting from the cursor, the applet reflects that point in each dot in turn and draws the chain of segments. Sometimes the last point comes back to the first: then the dots are the [midpoints](wiki:Midpoint) of the sides of a polygon. Whether that can happen depends only on how many dots you placed.

## Reflecting in a dot

A [reflection in a point](wiki:Point_reflection) `O` sends `A` to `2O - A`: the dot is halfway between the two. The applet starts with `p1 = A`, then for each dot `O_i` computes `p_{i+1} = p1 + 2(O_i - p1)` and draws that segment. The red rings are centred at `(A + p_n)/2`, the middle of the first point and the last one. The logic test transcribes this loop a second time from the applet's bytecode and compares every segment, ring centre and closing test on more than 200,000 configurations; they agree exactly.

## An odd number: one vertex

Write `S = O1 - O2 + O3 - ... + O_n`. With an odd number of dots the whole chain sends `A` to `2S - A`: that is one more reflection, this time in the fixed point `S`. So the red rings stay in one place as you drag, and the only starting vertex that closes the polygon is `A = S` itself — the centre of those rings is a vertex of the finished polygon. The page says that for odd `n` it is "probably possible" and that the problem "always has a unique solution"; the logic test confirms the strong version on all 15,625 triples of a small grid and on every odd size up to 25. It also checks that the closing vertex really satisfies `a_i + a_{i+1} = 2O_i` for each side.

## An even number: a shift

With an even number of dots the chain sends `A` to `A + 2(O2 - O1 + O4 - O3 + ...)`, a [translation](wiki:Translation_(geometry)) that does not depend on `A`. If that shift is zero the chain closes from *every* start, so there are infinitely many polygons; otherwise none closes and the red rings travel with the cursor. That is the precise meaning of the page's "If n is even something goes wrong." For four dots the shift vanishes exactly when `O1 + O3 = O2 + O4`: the diagonals of `O1O2O3O4` share a midpoint, so the dots form a [parallelogram](wiki:Parallelogram) in that order. This is the converse of [Varignon's theorem](wiki:Varignon%27s_theorem). The test checked all 1,679,616 ordered quadruples on a small grid: the page's "iff" holds, and a degenerate (collinear) parallelogram behaves the same way.

## What is faithful, and what changed

The applet snapped both coordinates to a 2-unit grid and called the polygon closed when both differences were less than 3; on that grid the tolerance never admits a wrong answer, which the test verifies exhaustively. Its 100-dot array could overflow on a 101st click; this page simply stops adding dots. The three little floating "eye" decorations were left out, and aiming the cursor with the arrow keys in Place points mode is an accessibility addition, so a keyboard player can put a dot without a mouse. Nothing about the mathematics was changed.

:::tip
Place three dots and drag the cursor: the red rings never move. Then press Reset, place four dots that make a parallelogram, and watch every starting point close the chain. Finally move one of the four dots off the parallelogram.
:::
