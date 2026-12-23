---
whatItShows: "a constructive proof of Hall's marriage theorem &mdash; when n girls each list some of n boys, can every girl marry a different boy from her list?"
howToPlay: click cells to toggle likes (1) and blanks (0). Press Step, Slow, or Fast to run the algorithm, or click row/column labels to swap them yourself.
---

Each column is one girl's list of boys (the rows marked 1). A matching that marries every girl to a different boy from her list is a [system of distinct representatives](wiki:System_of_distinct_representatives) &mdash; after swapping rows and columns, a diagonal of 1s.

## Hall's condition

[Hall's marriage theorem](wiki:Hall%27s_marriage_theorem) says such a matching exists if and only if every group of `k` girls, taken together, lists at least `k` different boys. The algorithm on this page finds a matching whenever that condition holds, and stops with a clear failure when it does not.

## Growing a diagonal of 1s

W. McWorter's procedure keeps a block of 1s already fixed on the diagonal and looks in the remaining lower-right block for another 1 to bring onto the next diagonal place (the Greedy phase). When that block is all zeros it tries a careful column swap, or regroups columns, or shrinks the problem &mdash; always either extending the diagonal or proving Hall's condition fails.

## A matrix that works only for even n

Put a 1 in every square next to the diagonal and 0s elsewhere (`a<sub>ij</sub> = 1` exactly when `|i&nbsp;&minus;&nbsp;j|&nbsp;=&nbsp;1`). For even `n` the algorithm finishes; for odd `n` it fails. That is exactly when Hall's condition holds: an odd-sized board leaves one girl short of a partner among the tight pairs along the strip.

:::tip
Reset until you get a messy board, press Fast, and watch whether you land on &ldquo;Finished, all are happy&rdquo; or &ldquo;Failed, the life's hard.&rdquo; Then try the even/odd strip by hand on size 4 and size 5.
:::
