---
game: "Two walks run between A and B: a blue one, and a red one that takes the same steps in the opposite order."
howToPlay: Drag the dots (or focus one and use the arrow keys) to move the grid or the ends of the walk, then press One walk.
---

Two walks run between the same two grid points: a blue one drawn from A, and a red one built from B by undoing the blue steps. Read from A, the red one takes the blue one's steps in the opposite order &mdash; and that is the surprise: a random walk looks just as random when you play it backwards.

## A walk that must arrive

Each step goes one square right and one square up or down. While the walk is far from B's row a fair coin decides the up or down; when it gets close the step is forced toward the row, so the walk lands on it exactly. The applet counts `N = B.x - A.x` steps and has to change the height by `B.y - A.y`. After N steps the height has changed by an amount with the same [parity](wiki:Parity_(mathematics)) as N, so when the two disagree - and the goal row is within reach - the applet drops one step: the walk can still arrive, but it then ends one square short of B.

## Backwards is still random

A [random walk](wiki:Random_walk) here is just a list of [fair coin](wiki:Fair_coin) tosses: up for heads, down for tails. The red walk takes the blue walk's list in the opposite order. Reversing a list of independent fair tosses gives another list of independent fair tosses, so the red walk is exactly as likely as the blue one.

## Why the red path is the blue one turned around

The blue walk is at `(A.x + k, y<sub>k</sub>)` after k steps. The red walk is built from B by undoing the steps one at a time, `(first.x - 1, first.y - step)`, so its k-th point is `(A.x + k, A.y + B.y - y<sub>N-k</sub>)` when no step was dropped: the blue path rotated half a turn about the midpoint of A and B. A half turn keeps a +1 or -1 step a +1 or -1 step, so the red walk is a random walk too. The logic test checks this for every A and B on the 20 by 10 grid, three seeds each, against a second transcription of the applet's own methods.

## The limit that stayed

If B's row is further from A's row than the number of steps, no walk can arrive, and the applet does not lengthen the walk: the blue path stops short of B's row. That is the applet's own limit, kept as it is.

:::tip
Put A and B on the same row and press One walk a few times: the blue and red paths are mirror images. Then move B one row up and watch the walk come out one step shorter.
:::

The applet's own page on cut-the-knot.org is gone. Its address, `Curriculum/Combinatorics/ReversedWalk`, now answers 404, and the Wayback Machine holds only a 2024 copy of that 404 page (its 2021 record points at the same copy), so the page's text could not be read. The claims above are the applet's own behaviour, checked against its bytecode in the logic test.
