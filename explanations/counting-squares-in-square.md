---
game: A small square slides around inside a big one, painting the spots it can sit on; there is nothing to win or lose.
howToPlay: Drag the blue square around the grid, or use the arrow keys. Every spot where the whole blue square fits turns orange. Change the sizes to see how many spots there are.
---

How many squares are there in a 5 by 5 grid? Not just 25: there are also 2 by 2, 3 by 3, 4 by 4 and 5 by 5 squares. The moving square counts them for you.

## One size at a time

An M × M square is fixed by its upper left cell. That cell can sit anywhere in a smaller square of side N − M + 1 (in the upper left corner of the big one, not the upper right as the original page says), so there are `(N − M + 1)²` squares of that size. The logic test dragged the square to every position for each N up to 12 and each M, and the painted cells came to exactly this number every time, matching a brute-force count.

## All sizes together

Adding over M = 1, 2, …, N gives `N² + (N−1)² + … + 1²`, the sum of the first N squares. The page writes the sum with a typo, but the closed form is right: `T = N(N + 1)(2N + 1) / 6`, a [square pyramidal number](wiki:Square_pyramidal_number). For N = 5 that is 55 = 25 + 16 + 9 + 4 + 1. The test checked this for every N up to 40, by adding and by brute force up to 12. Compare with the [triangular numbers](wiki:Triangular_number) you get from counting pairs.

## When the square is too big

The applet lets you type an M larger than N. Then nothing fits and nothing can be painted, even though the formula `(N − M + 1)²` would give a positive number for M = N + 2 (for example 1). The formula is only valid for M ≤ N.

:::tip
Set N = 6 and M = 3. How many places are there? Then try to guess how many squares of all sizes the 6 by 6 grid holds before checking: 91.
:::
