---
whatItShows: A grid of piles. Take the same amount from two neighbouring piles and try to empty the board &mdash; but some boards can never be emptied.
howToPlay: Click a pile, then a neighbour; Take sets how much is removed, and Speed subtraction keeps removing while both piles have enough. Put back undoes the last take.
---

The applet fills a rectangle with numbers by laying weighted [dominoes](wiki:Domino_tiling) on it, then lets you take the same amount from two neighbouring squares. Can you always empty the board? The page asks for the exact conditions and does not give a full answer; here is what is true.

## A board made of dominoes

The applet is named after B. A. Kordemsky (spelled &ldquo;Kardemsky&rdquo; here), whose bird-cage puzzle opens the page. It starts from all zeros and, for every horizontal and vertical pair of neighbours, adds one random amount to both squares &mdash; exactly what a pile of weighted dominoes looks like from above. Then it adds one extra pair between the top-left corner and a square at the bottom edge: two squares of opposite colour that are *not* neighbours unless N = 2. That extra pair is why the applet can hand you a board that cannot be cleared. Each pair gets a weight in `0..5` (the applet rounds `5 &middot; random`), so a square can be 0 and the board can even start empty.

## The colouring invariant

Colour the squares like a chessboard. Every take removes the same amount from one dark and one light square, so `dark total - light total` never changes: it is an [invariant](wiki:Invariant_(mathematics)). A cleared board has both totals 0, so a board can be cleared only if the two totals are equal. Every board the applet makes passes this test &mdash; the extra pair joins opposite colours too &mdash; which is why the invariant alone is necessary but not enough. The logic test checks it on every board reachable from zero on small boards.

## Two conditions are not enough

A second necessary condition: every square is at most the sum of its neighbours. Each unit taken from a square is taken together with a unit from a neighbour, and a neighbour can only give what it started with. The page shows a 4&times;4 board that meets both conditions and still cannot be cleared; the test confirms that with its own search, and finds a smaller one on a 3&times;4 board: `1 0 1 1 / 1 0 1 0 / 1 0 0 0`. Neither condition alone is enough either (for example `0 0 1 / 1 0 0` has equal totals but cannot be cleared). The page's text and its two pictures do not line up exactly, but the mathematical point is the one the test checks.

## The complete answer

Think of the board as a [bipartite graph](wiki:Bipartite_graph): dark squares supply their number, light squares demand theirs, and each domino is a route between neighbours. Clearing the board means shipping every unit along routes. [Hall's theorem](wiki:Hall&#39;s_marriage_theorem) (equivalently the [max-flow min-cut theorem](wiki:Max-flow_min-cut_theorem)) says this is possible exactly when the two totals are equal and, for *every* set of dark squares, their total is at most the total of all the light squares next to them. The single-square condition is just the smallest case; the page's counterexample passes that test but fails the bigger one. The logic test checks this condition against an exhaustive search on small boards, and against the flow answer on hundreds of random ones.

## What the applet shows

&ldquo;Speed subtraction&rdquo; simply repeats the same take while both squares still hold at least D. Taking pairs in a greedy order can get stuck even when a board *can* be cleared &mdash; with Take 7, on `1 0 0 / 7 10 4`, taking 7 from the bottom pair and then 3 leaves two isolated 1s &mdash; which is what &ldquo;Put back&rdquo; is for. One small difference from the page's words: the applet will not pick a square whose neighbours are all zero, though the page says to click any square.

The page's opening puzzle is a 3&times;3 board with two empty cages, `0 3 2 / 6 7 0 / 4 9 5`. The page says the children freed all the birds in 5 steps; the test finds a 5-step solution and confirms none is shorter.

:::tip
Try a 3&times;3 board with Take 1 and no Speed subtraction, and clear it by hand. Then press New board until you meet one you cannot clear &mdash; can you see which condition fails?
:::
