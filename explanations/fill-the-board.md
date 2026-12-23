---
game: Put some chips on a grid. A new chip may be added on any square that touches two chips; win by choosing the first chips so that the whole grid fills up.
howToPlay: In Set up, press squares to place chips. Then choose Play and press One step again and again. Go back to Set up to try a different start.
---

Chips stand on some squares of an `N × N` grid. A free square that touches at least two occupied squares (side by side, not diagonally) may be filled. How many chips do you need to start with so that the whole grid fills up?

## N chips are enough

Put `N` chips on a diagonal. Each square next to the diagonal touches two chips, so the next step fills the two lines beside it, and so on outwards: the whole grid is full after `N − 1` steps. The logic test ran this for every `N` up to 15. Other starts work too: of the 53,130 ways to place five chips on a 5 by 5 grid, 1,615 fill it. The test found that the diagonal is among the fastest (`N − 1` steps) and that the slowest ways take 1, 4, 9 and 14 steps for `N = 2, 3, 4, 5`, as the page invites you to find out.

## Fewer than N chips never do

Look at the <i>perimeter</i> of the filled squares, the number of square sides that have a free square or the edge of the grid on their other side. A free square with at least two filled neighbours has at least two of its four sides against filled squares: filling it hides those sides and exposes at most two new ones, so the perimeter never grows. A full grid has perimeter `4N`, and each chip at the start brings at most 4, so you need at least `N` chips. The test checked that the perimeter never grows at any step of any start for `N ≤ 4`, and that no start of fewer than `N` chips fills the board for every start up to `N = 5`.

## Order does not matter

The applet adds all possible squares at each step. If you add them one at a time in any order you reach the same final board, which the test confirmed on random starts. So the steps count only measures how fast the filling spreads.

As in the applet, a step adds the squares that touch at least two squares filled in an <i>earlier</i> step, so squares added together never help each other in the same step. Here the game also says when you have won (the grid is full) or got stuck.

:::tip
Try N = 5 with five chips in a plus shape, then in a row. Which fills the board, and which takes more steps?
:::
