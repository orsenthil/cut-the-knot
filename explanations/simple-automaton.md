---
game: Some squares are alive. Each tick, a square comes to life only if enough squares in its little pattern are alive. Watch every population eventually vanish. There is nothing to win &mdash; try to make it last.
howToPlay: Click squares to draw living cells, pick a rule, then press Step or Run. Clear, Random and the grid size start a new experiment.
---

A [cellular automaton](wiki:Cellular_automaton) applies the same simple rule to every square at once. Here the rules differ only in which neighbouring squares they look at and how many must be alive.

## The five rules

Every count includes the square itself. Rule `2n` looks above and to the right and needs two live squares; `3n` also looks below and needs three; `3d` looks at three squares stretching rightwards and needs three; `4n` looks up, down, left and right and needs four; `4d` looks at the four diagonal squares and needs four. Nothing wraps around the edge of the grid.

## Why everything dies

The rules are monotone: adding live cells to a population can never turn a surviving cell into a dead one. For four of the five rules, a population inside a rectangle stays inside that rectangle. Starting from a full rectangle, the pattern of extinction is easy to see, and every smaller population dies at least as fast. The exception is `3d`, which looks to the right, but a direct argument still shows that finite populations vanish.

## The two-step bound

For rule `2n` there is a sharper result from a 1973 olympiad: a population of `n` live cells dies out in at most `n` steps. The proof uses [induction](wiki:Mathematical_induction): remove the bottom row and the left column of the smallest rectangle containing the population; each smaller rectangle expires in time bounded by its live cells, leaving at most one corner survivor, which dies in one more step.

## What was checked

The test transcribes all five rule branches again from the bytecode and compares every cell over seeded grids. It checks that every finite random population dies under every rule, that rule `2n` meets the live-cell bound on every 3×3 population and on seeded 6×6 grids, and that the rules are monotone. It also checks the options, clicking, stepping and the messages.

:::tip
Clear the grid, then draw a diagonal line of five cells and run rule 2n. How many steps does it take?
:::
