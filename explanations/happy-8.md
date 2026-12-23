---
game: Counters sit on two overlapping circles, and you bring them all back to their starting places.
howToPlay: Press a small dot beside a counter to turn its circle one place. Use the buttons to shuffle, swap two counters, change how many there are, or start again.
---

Scrambling the counters looks chaotic, but every press does the same small job: it moves each counter one seat along a circle. Where a counter can go, and where it can never go, is decided by the way those moves combine.

## Every press is a cycle

If each circle carries `p + 2` counters, there are `n = 2(p + 1)` counters altogether and `M = p + 2` seats on each circle. Number the seats around the left circle `0, 1, &hellip;, M &minus; 1`. The two crossing seats are `0` and `M &minus; 1`; the right circle runs `0, M &minus; 1, M, &hellip;, n &minus; 1`. A left turn sends each counter to the next seat in the first list, a right turn to the next seat in the second, and a whole-set turn to the next seat in `0, 1, &hellip;, n &minus; 1`. Each press is therefore one [permutation](wiki:Permutation) of the seats, and any shuffle is a product of these three basic cycles and their reverses.

## What the page claims &mdash; and one place it fails

> Let n+2 be the number of counters on each of the two puzzle cycles; the total is 2(n+1). If n is odd then every even permutation can be obtained using r and l. With w as well, every starting configuration becomes solvable. If n is even, the puzzle is solvable from any start even with only r and l.

That is almost right. Exhaustive group calculations for every size the applet allows (4 to 14 counters) confirm the odd cases: at 4, 8 and 12 counters, `&lt;r, l&gt;` is exactly the [alternating group](wiki:Alternating_group) (half of all arrangements), and adding `w` gives all of them. For 10 and 14 counters `&lt;r, l&gt;` already gives all of them. The even case at **six** counters is the exception: there `&lt;r, l&gt;` has just 120 arrangements, not 720, so six counters admit starts that r and l alone cannot solve. Adding `w` restores all 720. The split is driven by [parity](wiki:Parity_of_a_permutation): at 4, 8 and 12 counters both basic cycles are even, so they can never produce an odd arrangement.

## Reading the Cycles box

The old applet printed the cycles of the *current* arrangement, including one-seat cycles, with no spaces: a swap of counters 3 and 4 at eight counters appears as `(1)(2)(34)(5)(6)(7)(8)`. To put things right you need the reverse cycle, so the display describes the scramble rather than the moves that undo it; the page's phrase &ldquo;a permutation needed to solve&rdquo; is a little loose. The six control counters at eight counters really are `1, 8, 7, 3, 4, 5`, exactly as the page says: the upper three turn clockwise, the lower three counterclockwise.

## From graph puzzles to this one

R. Wilson gave a complete theory of slider puzzles on [graphs](wiki:Graph_theory), but the Happy 8 layout is not covered by it; the page combines Wilson's lemmas instead. The original hit test at four counters has two controls on the same seat, so two of the six turns cannot be clicked there. This page draws them on separate rings so all six remain available; the rules themselves are unchanged.

:::tip
Try Cheat at eight counters: two counters swap, an odd change that l and r alone can never fix. Press the upper middle dot once (a whole-set turn), then see whether l and r can finish the job.
:::
