---
game: Join matching colours between two rows and discover a count that never changes.
howToPlay: Click two cells in the same row to swap them, or change the number of columns.
---

Shuffle the two rows as much as you like: the number of red links always matches the number of blue links.

## The unmatched cells

Each row has M red and M blue cells. Let x be the number of columns where both rows are red and u the number where both are blue. A red cell in the top row that is not joined must face a blue cell in the bottom row, and vice versa — so the number of unmatched reds in one row equals the number of unmatched blues in the other. That gives `M − x = M − u`, hence `x = u`.

## From two rows to a whole grid

In a bigger array with half of each colour in every row and column, the same argument applies between any two adjacent rows. Adding those equal counts over all row pairs and all column pairs gives equal total numbers of red and blue segments. The logic test checks every balanced pair of rows with 2, 4 and 6 columns, 500 random larger rows, and a balanced 4 by 4 grid.

:::tip
Swap cells until all the links vanish. What can you say about the two rows then?
:::
