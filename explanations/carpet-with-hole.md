---
game: "A carpet has a hole in the middle. It is cut into two pieces: can you slide them together to make a square carpet with no hole? There is nothing to win or lose."
howToPlay: Drag the dot on either piece, or focus it and use the arrow keys (Shift for bigger steps), until the piece clicks into the square. Pick a size, tick the grid, or press Reset to start over.
---

A carpet with a hole is cut into two staircase pieces. Slide one piece and the hole disappears, yet nothing has been added or taken away. Here is why the [area](wiki:Area) has to work out exactly.

## The cut and the hole

Write N for the long side of the rectangle. The carpet is N cells by N-3 cells, and the hole is N-4 cells by one cell. The cut is a staircase: every step goes two cells across and one cell up. It splits the rectangle into two pieces with the same number of cells. The button marked 9&times;12 is the applet's opening picture: N = 12, a 108-cell rectangle with an 8-cell hole and two pieces of 50 cells each.

## The one-line identity

Take away the hole and the carpet material is left over. Compare that with the square the two pieces make, whose side is N-2:

> `N(N-3) - (N-4) = (N-2)&sup2;`

For N = 12 that reads 108 - 8 = 100 = 10&sup2;. This is an [algebra](wiki:Algebra) identity, so it holds for every N, not just the seven sizes on the buttons. The logic test checked all seven sizes and 200 random board sizes, and confirmed cell by cell that the two pieces fill the cut carpet at the start and the square after the slide, with no gap and no overlap.

## Why the staircase fits

Move the right piece two cells left and one cell up (or the left piece two cells right and one cell down). The staircase teeth then mesh in the other direction: the small notches line up with the small tabs. Each piece keeps its area while it moves, so the new shape must have the same area as the old one &mdash; an [equidecomposition](wiki:Equidecomposition) of a rectangle and a square. The grid shows the cells that make the counting easy.

## A very old puzzle

Bogomolny's page credits both Sam Loyd and Henry Dudeney with versions of this carpet puzzle; it appears in Frederickson's book on dissections. The general fact behind it is the [Wallace&ndash;Bolyai&ndash;Gerwien theorem](wiki:Wallace%E2%80%93Bolyai%E2%80%93Gerwien_theorem): any two polygons of the same area can be cut up and rearranged into one another. The rules and cell geometry here follow Bogomolny's applet; the drawing and snapping were written afresh for this page.

:::tip
Try 3&times;6 first and count the cells by hand, then jump to 15&times;18 and watch the same identity hold.
:::
