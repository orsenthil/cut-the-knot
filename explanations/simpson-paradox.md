---
game: Two blue lines and two green lines start from the same corner. Each green line is steeper than its blue partner, yet adding the two greens together can give a shallower line. There is nothing to win &mdash; see if you can make that happen.
howToPlay: Drag the four dots, or focus one and use the arrow keys (Shift for bigger steps). Tick names to label the dots; press Reset for the starting picture.
---

Two groups are compared twice, once piece by piece and once in total. The piece-by-piece winner can lose the total comparison. That is Simpson's paradox, seen here as the slopes of four vectors.

## Slopes of the four lines

A point `(x, y)` joined to the corner has slope `y / x`: the steeper the line, the bigger the slope. In the starting picture `B1` is steeper than `A1`, and `B2` is steeper than `A2`.

## Adding the vectors

Adding two vectors means adding their coordinates, so the combined slope is `(y1 + y2) / (x1 + x2)`. In the starting picture the two green vectors add to `(250, 170)`, with slope `0.68`, while the blue ones add to `(110, 90)`, with slope about `0.82`. The greens were steeper separately but shallower together &mdash; the paradox.

## Why it is possible

The combined slope is an *x-weighted average* of the two slopes: `(x1&middot;s1 + x2&middot;s2) / (x1 + x2)`. It must lie between `s1` and `s2`, but it is much closer to whichever slope has the larger `x`. Drag one steep green point to have a very large horizontal distance and the other comparisons can reverse in the total.

## What was checked

The logic test checks the starting slopes and, over 20,000 seeded random positions, verifies that each combined slope really is the weighted average of its pair. It also finds positions where the paradox happens and positions where it does not, showing that two individual wins do not force a win in the sum. Dragging and keyboard moves, option clamping and messages are checked too.

:::tip
Drag B1 far to the right while keeping its height, then watch how little its steep slope counts in the green total.
:::
