---
game: Put the numbers back in order from 1 in the top-left corner across each row to the bottom-right.
howToPlay: Press any arrow around the edge to slide that row or column, letting tiles wrap around to the opposite side. Use Shuffle to scramble the board, or pick a different surface to change how the edges wrap.
---

Although this grid looks like Sam Loyd's 15-puzzle, there is no empty square and the whole puzzle behaves like a flat Rubik's Cube: every move rotates an entire loop of tiles around a closed surface.

## Rows, columns, and cycles

Each position of the `N &times; N` board is a [permutation](wiki:Permutation) of the numbers `1` through `N&sup2;`. Turning on **Cycles** (available up to `5 &times; 5`, just as in the original applet) writes that permutation as disjoint [cycles](wiki:Cyclic_permutation). A single slide on a torus shifts `N` numbers in a loop, so it is an `N`-cycle. On a twisted surface, a slide that crosses a reversed edge carries tiles from row `r` into its mirror row `N &minus; 1 &minus; r` and back, forming a single `2N`-cycle (unless `N` is odd and you slide the middle row or column, which mirrors onto itself as an `N`-cycle).

## Parity on a torus

Every permutation has a [parity](wiki:Parity_(mathematics)): a cycle of length `k` can be written as `k &minus; 1` swaps, so it is *even* when `k` is odd and *odd* when `k` is even. On a [torus](wiki:Torus), every move is an `N`-cycle:

> `N` odd &rArr; every move is even (parity is an invariant).
> `N` even &rArr; every move is odd (parity flips on every slide).

On the `3 &times; 3` torus, parity locks the puzzle into the alternating group `A<sub>9</sub>`: an exhaustive search confirms that exactly `9! / 2 = 181,440` of the `362,880` arrangements are reachable, splitting the puzzle graph into two disconnected components. On the `4 &times; 4` torus, however, every arrangement is solvable &mdash; even swapping just two adjacent tiles while leaving the other fourteen fixed.

## Twisting the edges: Klein bottle and projective plane

The small square diagram shows how opposite edges are glued. On a [Klein bottle](wiki:Klein_bottle), the left and right edges are glued with opposite arrows, so horizontal slides couple row `r` with row `N &minus; 1 &minus; r` into a `2N`-cycle. On the [projective plane](wiki:Real_projective_plane), both pairs of opposite edges are reversed, so both rows and columns pair up. Because `2N` is always even, a `2N`-cycle is always an *odd* permutation &mdash; even when `N` is odd. Exhaustive verification on `3 &times; 3` confirms that both the Klein bottle and the projective plane break the parity barrier and reach all `9! = 362,880` permutations.

## A small note on the original applet

The original cut-the-knot page describes the numbers as starting from `0`, whereas the Java applet itself numbers the grid from `1` to `N&sup2;` to match its 1-based cycle display. This port follows the applet's `1`&ndash;`N&sup2;` numbering and fixes a minor bug in the applet's shuffler that skipped most vertical moves.

:::tip
Try this: on the 4 &times; 4 Torus, turn on **Cycles** from the solved board and slide Row 1 right, Column 1 down, Row 1 left, and Column 1 up. That four-move commutator leaves thirteen tiles untouched and produces a pure 3-cycle `(1 4 13)`.
:::
