---
game: Jump scouts over neighbouring scouts into the empty desert, and get one scout to the very top row.
howToPlay: Press a scout, then an empty cell two steps straight up, down or sideways over another scout. The jumped-over scout disappears.
---

This is a checker-jumping puzzle, a cousin of [peg solitaire](wiki:Peg_solitaire): a solid army of scouts sits below a line, the desert above it is empty, and you climb by jumping over your own scouts. The jumped-over scout is removed, so climbing higher always costs scouts.

## Every jump spends a scout

A jump is two steps in a straight horizontal or vertical line: over a scout, landing on empty ground. Diagonal steps never count, and you cannot jump over an empty cell. Each jump moves one scout and removes the one it jumped over, so the number of scouts falls by exactly one every jump. From the solid starting army you have `X &times; Y` scouts, and after `n` jumps you have `X &times; Y &minus; n` left.

## Climbing needs help from the sides

Entering the desert is not enough: you win only when a scout reaches the very top row, having crossed every desert row. To climb twice in the same column, a second helper scout must stand in the cell you jumped from, so sideways jumps are how you refill a column. With the default army (6 wide, 3 rows deep, 2 desert rows) three jumps are enough: push a scout up one row into the desert, slide a neighbouring scout sideways into the gap it left, then jump that scout to the top row.

## Wider armies climb higher

Deeper deserts need more room to manoeuvre. A solid army 4 scouts wide and 3 rows deep can reach the top over a 2-row desert, but it cannot reach the top over 3, 4 or 5 desert rows: every possible sequence of jumps from that army stays below the top row. Widening the army to 5 scouts makes a 3-row desert reachable, in seven jumps.

## Five rows up is impossible

There is a hard limit, and it shows how deep an army can ever climb. Give each cell a weight: the [golden ratio](wiki:Golden_ratio)&rsquo;s reciprocal `&phi; &asymp; 0.618`, raised to the power of the cell&rsquo;s Manhattan distance from the target cell, where `&phi;&sup2; = 1 &minus; &phi;`. A jump toward the target leaves the total weight unchanged, and any other jump lowers it, so the total weight can never increase. For a target five rows above a completely full half-plane of scouts, that starting total weight is exactly 1 &mdash; but a scout standing on the target alone already weighs 1, with every other remaining scout adding more. That is a contradiction.

So five rows into the desert is impossible, however many scouts start below the line and however long the sequence of jumps. There is no smallest army for that depth: the answer is never. Four rows up is possible, but it takes a large army arranged with care; use Set position to try your own arrangements below the line.

:::tip
Try Level 3 with an army 5 wide and 3 deep, and look for a seven-jump climb. Then widen the army and hunt for a way deeper.
:::
