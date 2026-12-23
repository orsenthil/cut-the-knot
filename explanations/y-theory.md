---
game: "Explore the game of Y: every cell gets a blue or red chip, and a player wins by joining all three sides of the triangle."
howToPlay: "Click a cell to switch its colour. Tick \"Show subgame\" to see the smaller board hidden inside, then press Shrink to play with it."
---

A board of Y is a triangle of hexagonal cells. No matter how the chips are placed, one of the two colours will always join all three sides — and never both. This page is the applet that walks through the proof.

## Chains and sides

Neighbouring cells share an edge. A *chain* is a string of touching cells of one colour. Give a cell three numbers `(i, j, k)` that add up to `n &minus; 1`: the three sides of the board are where `i = 0`, `j = 0` or `k = 0`. A player wins when one of their chains touches all three. The game [Hex](wiki:Hex_(board_game)) is Y with two corners already filled: colour them with opposite chips and the two vacant corners become the extra sides.

## Shrinking the board

Look at any upward-pointing triangle of three cells. Give the new cell at its centre the colour that appears at least twice — a majority vote. Doing this for every such triangle turns a board of size `n` into one of size `n &minus; 1`. A chain in the big board still shows up as a chain in the small one, so a winning chain survives each shrink. Keep going until the board is a single cell: that cell has a colour, so somebody won, and only one player can win at a time. This is [induction](wiki:Mathematical_induction) on the size of the board.

## What the check found

The easy proof above has a gap: it does not show that a winning chain in the *small* board must have come from a winning chain in the big one. Jack van Rijswijck supplied the missing argument, which is why the original applet's claim needed care. This port's logic test checks every colouring of the boards of sizes 1 to 5 (and 20,000 colourings of size 6): each has exactly one winner, shrinking never changes who won, and Steve Meyers's short cut also holds — a board is a win exactly when at least two of its three edge-removed subboards are. The applet's own about-box says "Shapes of Constant Width", a leftover from a different applet; the board and the argument here are Y.

:::tip
Tick "Show subgame" and shrink a few times. Can you spot a board where the small board has a chain but the big one does not?
:::
