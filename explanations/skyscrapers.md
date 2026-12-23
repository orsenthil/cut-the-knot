---
game: Fill the grid with buildings of heights 1 to N so no number repeats in any row or column, and each border number matches how many buildings you can see from that side.
howToPlay: Click or tap a square to raise its building (or use arrow keys and 0–8). Taller buildings hide shorter ones behind them.
---

Skyscrapers combines two classic combinatorial ideas: arranging symbols without repetition in a grid, and counting how many new maxima appear as you scan a sequence from one end.

## Latin squares and visibility

Every row and every column of a solved board is a [permutation](wiki:Permutation) of `1, 2, …, N`, so the whole grid is a [Latin square](wiki:Latin_square). Looking into a row or column from an edge, you see a building whenever it is strictly taller than every building in front of it—that is, each visible building is a *left-to-right maximum* (or record) of the sequence.

Two extreme clues give immediate deductions: a clue of `1` forces the tallest building `N` into the very first square on that side, while a clue of `N` forces the entire line to be `1, 2, …, N` in ascending order.

## Clue bounds and counting

Look at any row or column from both opposite ends. The tallest building `N` is always visible from both sides, and every other building can be visible from at most one side (whichever side lies before `N`). That immediately bounds the sum of opposite clues:

> `2 &le; left + right &le; N + 1` &nbsp;and&nbsp; `2 &le; top + bottom &le; N + 1`

In combinatorics, the number of permutations of `1, …, N` with exactly `k` visible buildings from the left is the unsigned [Stirling number of the first kind](wiki:Stirling_numbers_of_the_first_kind) `c(N, k)`. For `N = 4`, there are `6` permutations with clue `1`, `11` with clue `2`, `6` with clue `3`, and only `1` with clue `4`.

## Uniqueness and a note on the original applet

Exhaustive search confirms that for `N = 2` (2 Latin squares) and `N = 3` (12 Latin squares), all `4N` border clues uniquely determine the grid. Starting at `N = 4`, however, two distinct Latin squares can share all 16 clues when taller buildings shield an interior `2 &times; 2` swap of `1`s and `2`s. Any valid Latin square matching every clue is accepted as a solution.

In the original Java applet, `CheckClues` verified that each row and column summed to `N(N + 1)/2` rather than checking for duplicates, which could let a repeated-number line like `[2, 2, 3, 3]` slip past the row check. This port follows the puzzle statement on the page and enforces the true Latin-square rule.

:::tip
Try turning on **Skyscrapers** view at `N = 4` and starting with any clue of `1` or `4`—seeing the towers rise in 3D makes the sightlines easy to spot.
:::
