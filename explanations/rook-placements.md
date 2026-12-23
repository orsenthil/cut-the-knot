---
game: Put one rook in every row and every column, only on the open squares, so that no rook can take another. Find every way to do it.
howToPlay: Click an open square to place a rook, and click a rook to take it off. Each full answer you find is added to the list.
---

Write the board as a square of numbers: 1 for an open square, 0 for a blocked one. Each way of putting `n` rooks in different rows and columns is one of the `n!` products in the permanent. That product is 1 if all its squares are open and 0 if not. So the number of placements is exactly the [permanent](wiki:Permanent_(mathematics)) of the board.

## Matchings

Think of the rows as people and the columns as jobs, with an open square meaning "this person can do this job". A placement gives everyone a different job: a perfect [matching](wiki:Matching_(graph_theory)). The permanent counts the perfect matchings.

## Is there one? Easy. How many? Hard.

Finding one placement, or proving there is none, is fast. Place rooks row by row, and when you get stuck, shuffle earlier rooks along an "augmenting path". This takes about `n&sup3;` steps. [Hall's theorem](wiki:Hall%27s_marriage_theorem) says exactly when it fails: some set of `k` rows has fewer than `k` open columns between them. Counting all the placements is a different story. Leslie Valiant proved in 1979 that it is [#P-complete](wiki:Sharp-P-complete): a fast way to count them would give a fast way to count the solutions of every NP puzzle. This is the counting version of P versus NP, written FP versus #P.

## Checked

The logic test counted the placements on 600 random boards and compared the count with the permanent worked out from its products. It also checked that the quick existence test and Hall's condition agree with "the count is not zero".

:::tip
On a board made of two separate blocks, the count is the product of the blocks' counts. Can you see why?
:::
