---
game: Draw the required number of bridges between the poles so that a path starting at the top arrow lands on the bottom arrow.
howToPlay: Drag horizontally from one pole to another to add a bridge. As soon as you finish the last bridge, the path is traced automatically.
---

Every time you walk down a pole and meet a horizontal shuttle, you cross to its other pole. Because each shuttle simply swaps the two travellers on its endpoints, a board of shuttles computes a [permutation](wiki:Permutation) of the poles.

## Tracing backwards from the goal

A shuttle between poles `i` and `j` is a [transposition](wiki:Transposition_(mathematics)) `(i,j)`: it is its own inverse. That means walking up from the bottom target arrow follows the exact same bridges in reverse, and no two top poles ever merge at the bottom. To solve a 1-shuttle puzzle, trace down from the start arrow to see where the path currently ends, say pole `e`. If `e` is not the target pole `t`, a single shuttle `(e,t)` placed near the bottom redirects the path straight to `t`.

## What if the path already lands on the target?

Sometimes the existing shuttles already guide the start arrow to the target arrow, yet the puzzle still asks you to draw one or more shuttles. With `3` or more poles, there are always at least two poles away from the path at the bottom: placing a shuttle between two unused poles leaves the start-to-target itinerary completely untouched. In fact, with `N &ge; 3` poles, every problem is solvable for any required number of shuttles.

## The two-pole parity trap

With only `N = 2` poles, there are no unused poles left to absorb an extra shuttle: every shuttle you draw must connect pole 1 and pole 2, flipping the [parity](wiki:Parity_of_a_permutation) of the permutation every time. If the existing path ends on pole `e` and you must draw `k` shuttles, you can reach target `t` if and only if `(e &ne; t)` matches `k` being odd. Because the puzzle picks start and target poles at random, exactly half of all 2-pole problems have no solution.

:::tip
Try switching to 3 poles and 2 shuttles: can you solve it by placing both shuttles in the middle of the board instead of near the bottom?
:::
