---
game: break the bar into single squares in as few snaps as possible.
howToPlay: click any line inside a piece to snap it there.
---

This is a browser version of Alexander Bogomolny's ["Breaking Chocolate Bars"](https://www.cut-the-knot.org/proofs/chocolad.shtml). However you snap it &mdash; big pieces first, one row at a time, at random &mdash; a bar with R rows and C columns always takes exactly RC&nbsp;&minus;&nbsp;1 breaks to reduce to single squares. There's no way to do it in fewer, and no way to need more.

## Counting pieces instead of squares

Every break, wherever you make it, turns exactly one piece into two &mdash; that's all a break can do. So each break raises the piece count by exactly 1. A whole bar starts as 1 piece, and you're done when there are RC pieces (one per square), so the number of breaks is forced:

> `breaks = (final pieces) &minus; (starting pieces) = RC &minus; 1`

This kind of argument &mdash; find a quantity that changes by a fixed amount on every move &mdash; is the same idea behind the [invariants](wiki:Invariant_(mathematics)) in the other games on this site; here the "invariant" is simplest possible: the count just goes up by exactly one, forever, so the total is fixed before you make a single move.

## Or prove it piece by piece

The same fact also falls out of [induction](wiki:Mathematical_induction) on the number of squares N. A single square needs 0 breaks &mdash; that's the base case. Split any bar of N squares into two smaller bars of *m<sub>1</sub>* and *m<sub>2</sub>* squares (*m<sub>1</sub>*&nbsp;+&nbsp;*m<sub>2</sub>*&nbsp;=&nbsp;N). If each smaller bar needs one fewer break than its square count, finishing both plus the break that made the split costs:

> `1 + (m<sub>1</sub> &minus; 1) + (m<sub>2</sub> &minus; 1) = (m<sub>1</sub> + m<sub>2</sub>) &minus; 1 = N &minus; 1`

which is the same formula one size up &mdash; so it holds for every N once it holds for 1.

## The same fact shows up everywhere

Bogomolny lists several puzzles that are secretly the same problem: cutting 25 tree trunks into 75 logs takes 50 cuts; a 75-team [single-elimination tournament](wiki:Single-elimination_tournament) needs exactly 74 matches to crown a winner; an N-piece jigsaw puzzle takes N&minus;1 moves to assemble. Each one is "start with many independent pieces, combine one pair at a time, count how many combinations reach a single whole" &mdash; and the answer is always (pieces) minus 1.

:::tip
Try it: break a 4&times;5 bar as fast or as slowly as you like &mdash; big even splits, one row at a time, or totally at random &mdash; it's always 19 breaks.
:::
