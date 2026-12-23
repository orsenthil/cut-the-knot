---
game: This is a grid of squares and circles crossed by straight lines. The lines can look bent even though they are not.
howToPlay: Choose a colour order and a dot size, then drag the dot in the middle to slide the see-through top layer. You can focus that dot and use the arrow keys too.
---

Akiyoshi Kitaoka's picture makes your eyes certain that the lines curve. The surprising thing is that no line in the drawing bends at all. A second, see-through copy of the picture sits on top of the first; sliding it makes the straight lines easy to pick out.

## The exact claim: every line is straight

Eight upright and eight flat lines are drawn across the grid. An upright line is drawn from one fixed `x` to the same `x`; a flat one is drawn from one fixed `y` to the same `y`. The gaps between neighbours are all exactly one square wide, `Side = floor(min(width, height) / 10)`. Nothing in the drawing code ever computes a curve. The logic test checks all `24 × 18 × 6 × 4 = 10,368` colour-order, radius, offset and canvas combinations against a second reading of the applet's bytecode: the lines are [straight](wiki:Line_(geometry)) and equally spaced in every one.

## Two copies, one shifted

The applet paints the picture once, then paints it again with colours that have alpha `128` instead of `255` — about half transparent. The second copy is moved by two whole numbers, `dx` and `dy`, from the spot where you drag. Moving it is a [translation](wiki:Translation_(geometry)): every square, circle and line moves by the same `(dx, dy)`, and none changes colour or shape. The test compares the two copies shape by shape over 1,296 offsets and colour orders, and they always match exactly. Drag the dot far enough and the straight lines of the top copy lie across the bottom copy, so your eye can follow them.

## Squares, circles and the four letters

The bottom of the picture is a `9 × 9` grid. Square `(i, j)` uses the first colour when `i + j` is even and the second when it is odd, a plain [parity](wiki:Parity_(mathematics)) test. The circles sit at the `8 × 8` inner grid points with diameter `2 × radius`; their black-and-white pattern comes from the applet's own table, whose two diagonals of four-by-four blocks have opposite phases. The 24 colour buttons are all the [permutations](wiki:Permutation) of G (grey), L (light grey), W (white) and B (black). The radius slider covers the same `2…19` values as the original scrollbar.

## What the page says, and what a test can check

The original page says the lines seem to bulge away from the centre with `GLWB` and towards it with `GLBW`. That is a claim about what people see, so no program can prove or disprove it; both orders have exactly the same straight-line geometry here, and a test confirms it. What the test can check is the geometric claim behind the trick: the lines are straight, the two copies differ only by a translation, and the half-transparent copy really is half transparent. See the [optical illusion](wiki:Optical_illusion) with your own eyes by switching between those two orders.

:::tip
Try `GLWB` with radius 10, then switch to `GLBW` and drag the dot one square (about 32 steps) to the right: the circles of the top copy will sit over a new set of lines.
:::
