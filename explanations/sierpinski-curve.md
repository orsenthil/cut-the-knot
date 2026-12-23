---
game: Watch one long line fold into more and more corners until it fills a whole square.
howToPlay: Click the picture to see the next, more detailed line. Drag the dot to test a spot, or use the sliders to pick a level and a step.
---

A line has no width, so how can it ever fill a square? The trick is that "the curve" is not one polygon but the limit of a whole sequence of polygons, each with four times as many straight pieces as the one before.

## One word builds the whole line

The applet does not draw a fractal by recursion at paint time. It keeps a word of eight symbols: four diagonal steps and four longer straight steps. To pass from one picture to the next it replaces each symbol by four symbols, removes the last symbol of each rotated copy, joins the four copies and rotates the whole word by `⌊n/2⌋ + ⌊n/8⌋` places. At level `d` the word has `4^d` symbols, so the closed polygon has `4^d` straight pieces and `4^d` distinct corners, all inside a `2^d × 2^d` grid. The logic test rebuilds the word and every vertex for eighteen canvas sizes and all their levels, and they agree with a second transcription of the applet's methods exactly.

## The equations Sierpinski solved

Sierpinski asked for a bounded, continuous, even [function](wiki:Continuous_function) `f` with

> `f(t) + f(t + 1/2) = 0` for every `t`, and `2f(t/4) + f(t + 1/8) = 1` for `0 ≤ t ≤ 1`.

Then the pair `(f(t), f(t − 1/4))` for `0 ≤ t ≤ 1` passes through every point of the square `[−1, 1]²`: a genuine [space-filling curve](wiki:Space-filling_curve). The quoted equations already force a few values. Writing them at `t = 0, 1/2, 1` gives `2f(0) + f(1/8) = 1`, `2f(1/8) + f(5/8) = 1` and `f(1/8) + f(5/8) = 0`, so `f(1/8) = 1`, `f(0) = 0` and `f(5/8) = −1`. Applying the second equation twice gives `f(t + 1) = f(t)`, and then `2f(1/4) + f(9/8) = 1` with `f(9/8) = f(1/8) = 1` gives `f(1/4) = f(3/4) = 0`. The test checks all of this as exact linear algebra, so the page's equations are consistent.

## Only a limit really fills the square

Each finite polygon visits just part of its grid: at levels 1 to 5 it passes through 3, 12, 48, 192 and 768 cells of the 4, 16, 64, 256 and 1024 cells available. So "passes through every point" is a statement about the [limit](wiki:Limit_(mathematics)), not about any one picture — the test confirms the count stays below `4^d` at every level. Pólya later noticed that a diagonal of the square divides the limit curve into two pieces, each living in one half of the square. The applet keeps clicking through the same cycle of levels, like a [Hilbert curve](wiki:Hilbert_curve) that visits the subsquares in the same order.

:::tip
Turn on the grid and step to level 5, then drag the slider slowly from 0 to 100. Watch the marker walk all 1024 pieces of the line without ever lifting off the square.
:::
