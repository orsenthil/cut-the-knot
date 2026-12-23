---
game: Some chips stand on a checkerboard, one in each row and one in each column. Slide chips down, always two at a time, until every chip is on the bottom row.
howToPlay: "Press two chips to pick them, then press Make move: both slide down one square. A chip on the bottom row cannot be picked. Can you get all of them down?"
---

Call a chip's <b>height</b> the number of squares between it and the bottom row, and the height of a position the sum of the heights of its chips. The game is won exactly when the height is 0.

## Every move lowers the height by 2

A move slides two chips down by one square each, so the height of the position drops by exactly 2. Starting from an odd height you can never reach 0, so an odd position is not solvable. At the start the chips stand one in each row, so the heights are 0, 1, …, N−1 and the starting height is `N(N−1)/2`. This is even exactly when N leaves remainder 0 or 1 when divided by 4. So the game can be won for N = 4, 5, 8, 9, 12, 13, 16, 17, 20, and for the other sizes (3, 6, 7, 10, 11, …) it is impossible whatever you do. The test confirmed this by trying every possible sequence of moves from every placement for N = 3 to 6.

## A strategy that always works

When the height is even, there is a way: *always move the two chips that are highest.* Sort the heights of the chips: at the start they are 0, 1, …, N−1 with no gaps. Moving the two highest down keeps the sorted list free of gaps. A blocked position (one chip left, high up at an even, non-zero height) would need a gap, so it never happens, and since the height keeps falling the process ends with every chip on the bottom row. The test played this strategy from every starting placement for N up to 8 (all N! placements), with the ties broken in seven different ways each: for even heights it won every time with no gap ever appearing, and for odd heights it always ended blocked with one chip left at an odd height.

## Try it

The Show a good move button highlights the two chips the strategy would move. Use it, and compare with your own choices.

:::tip
Pick N = 5 and try to win without the hint. Then pick N = 6. Why can you never win?
:::
