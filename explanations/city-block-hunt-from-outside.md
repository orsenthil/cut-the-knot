---
game: A treasure is hiding under one square of the grid. Find it by touching squares.
howToPlay: Touch a pale square just outside the grid to learn how many steps away the treasure is. Touch a square inside the grid when you think you have found it.
---

One number from a touch outside the grid can narrow the hunt to a whole diagonal. Here is why that happens, and why the treasure is always somewhere on the lit squares.

## Counting blocks, not straight lines

The clue is the [taxicab distance](wiki:Taxicab_geometry): you may only step along the grid, never across a corner. If the treasure is in column `tc`, row `tr`, then touching square `(col, row)` reports `d = |col &minus; tc| + |row &minus; tr|`.

The original applet stores the treasure as a point whose `x` is the row and whose `y` is the column, but it draws the chest and computes the clue with the same swap, so the rule above is exactly what a player sees.

## Why a corner touch gives a diagonal

Touch the strip left of row `r`. Its column is `&minus;1`, so the clue is `(tc + 1) + |r &minus; tr|`. A square `(c, s)` could hold the treasure when `c + |s &minus; r| = tc + |r &minus; tr|`, and putting `c = tc`, `s = tr` makes both sides equal, so the treasure is never ruled out. Next to a corner, `r` is `0` or `N &minus; 1`; the absolute value then becomes `s` or `N &minus; 1 &minus; s`, and the equation collapses to `c + s = constant` or `c &minus; s = constant` — a single [diagonal](wiki:Diagonal) through the treasure. This is the modification's point: it makes the diagonal easy to see.

## What the test confirmed

The logic test walked every treasure square against every touchable square for `N = 2` to `8` — 13,951 pairs — and compared each result with a second transcription of the applet's own click method: the corner rejection, the clamp onto the nearest strip, the stored clues and the distance all agree. It also confirmed that every clue's locus contains the treasure, that all eight corner-adjacent touches give a single diagonal, and that *Show hint* lights exactly the union of those loci. One deliberate change: the page says the game stops when the treasure is found, and so this port ends the play there; the original applet kept accepting clicks and could hide the chest again.

:::tip
Try two touches next to different corners. The two diagonals usually cross at exactly one square — the treasure. Can you explain why the crossing cannot be anywhere else?
:::
