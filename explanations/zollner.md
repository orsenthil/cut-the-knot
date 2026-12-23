---
game: This is a picture of long lines crossed by short turning lines. The long lines can look tilted, but they never tilt.
howToPlay: Drag the two red dots to lay the red test line over a long line, or focus a dot and use the arrow keys. Change the controls and watch the short lines turn.
---

Rows of short lines turn over a set of long lines, and the long lines can seem to lean or spread apart. This is a classic [optical illusion](wiki:Optical_illusion): the looking changes while the drawing does not. The red test line is there so you can check the drawing rather than trust the looking.

## The long lines point the same way

Each setting draws one family of long lines. Horizontal ones run from `(0, y)` to `(width, y)`, so every one has direction `(1, 0)`. Vertical ones run from `(x, 0)` to `(x, height)`, with direction `(0, 1)`. Slanted ones all run by the same vector, `(W, -H)` scaled up, where `W` and `H` are the width and height of one grid cell. Lines with the same direction are [parallel](wiki:Parallel_(geometry)), and neighbouring lines are shifted by the same step each time — a [translation](wiki:Translation_(geometry)) of a line is a line pointing the same way, so the gaps are equal too. None of this involves the short lines at all: their length, their turn step and their pattern can change without moving a single end of a long line. When a count is set to 0 there are no horizontal or vertical long lines to compare, and with only one long line there is no pair to compare either; whenever at least two are drawn, they are parallel and equally spaced.

## The short lines turn in steps

At each grid point a short line is centred, and its two ends are the centre plus and minus `(dx, dy)`, where `dx` and `dy` come from turning through one of 100 steps: `dx` is the rounded value of `Side × cos θ` and `dy` is the rounded value of `Side × sin θ`, with `θ` growing by one hundredth of a full turn each step. Its length is `2 × √(dx² + dy²)`, which is close to `2 × Side` but need not be exact, because `dx` and `dy` are whole numbers. The three patterns decide whether a short line is mirrored. `Same` mirrors none of them. `Line alternate` mirrors alternate rows for horizontal long lines and alternate columns for vertical ones; for slanted long lines it alternates along the diagonals, using the swapped ends `(dy, -dx)` on one diagonal and the mirrored ends on the other. `Checker alternate` mirrors a short line exactly when the sum of its column and row numbers is odd — a [parity](wiki:Parity_(mathematics)) test. Mirroring or swapping changes which way a short line points, and lines pointing many different ways around a long line are what make its direction hard to judge by eye.

## Lay a test line on top

Two lines are parallel exactly when their direction vectors have cross product `0`: for direction vectors `(a, b)` and `(c, d)` that is `ad − bc = 0`. The angle between the lines is then `0°`, and the picture reports that angle for your red test line against the long lines. Parallel is not the same as lying on top: the test line also has to be at distance `0` from a long line for the two to coincide, which happens at the start and whenever you slide the test line onto one. A [straight line](wiki:Line_(geometry)) through two points is fixed by those points, so dragging the two red dots to the ends of any long line settles the question for that line exactly, with no measuring needed.

## Tilt is in the looking

Surrounding lines give a reference for what counts as level or upright, and a field of short lines pointing at many angles can pull that reference sideways, so a long line between them can look tilted even though its two ends have the same `y` (or the same `x`, or the same slope as every neighbour). The exact statements are the ones above: the long lines keep one direction and equal gaps in every setting, and the short lines only change their own direction. Seeing follows one set of facts, drawing follows the other.

:::tip
Try this: switch the turning off, set the number of rows to 18, and step the turn one step at a time. Then set the short-line half-length to 0, so the short lines shrink to points, and notice that the long lines suddenly look level. Step the half-length back up and watch the tilt come back.
:::
