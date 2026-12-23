---
game: turn every light off on a 4&times;4 board that wraps like a doughnut (the top row touches the bottom, and the sides wrap too).
howToPlay: click a light to flip it and its four neighbours. Hint rings the cells you need to press; Undo takes back a click.
---

Each press flips five cells on the torus. Over [GF(2)](wiki:GF(2)) (arithmetic mod&nbsp;2), pressing twice cancels, and the order of presses does not matter. So a plan is just a 16-bit vector: press or don't, once each.

## The move matrix squares to the identity

Line the sixteen cells up and let `A` be the 16&times;16 matrix whose `j`-th column is the pattern made by pressing cell `j` alone. A starting board `v` is cleared by a strategy `s` exactly when `A s = v` (mod&nbsp;2). On this 4&times;4 torus one can check that `A<sup>2</sup>&nbsp;=&nbsp;I`, so `A` is its own inverse and the unique solution is `s&nbsp;=&nbsp;A v`.

## Parity of the neighbourhood

Multiplying by `A` just sums each cell's five-neighbourhood mod&nbsp;2. So the Hint checkbox marks exactly the cells whose current [parity](wiki:Parity_(mathematics)) (count of lit neighbours, including itself) is odd — and pressing those, in any order, turns the board off. Missigman and Weida proved the same rule by watching how presses change those parities: only pressing a cell flips its own parity.

## Why the intersections matter

On this board, any two distinct plus-shaped neighbourhoods share either no cells or exactly two. Pressing another cell therefore changes a given cell's lit-count by an even number (0 or &plusmn;2), so it cannot flip that cell's parity — which is why the parity rule works so cleanly here.

:::tip
Tick Hint, note the ringed cells, turn Hint off, and press only those. Every random board clears in at most sixteen clicks.
:::
