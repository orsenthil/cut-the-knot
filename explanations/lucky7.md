---
game: Slide the counters around two overlapping rings until they sit at home in order, from 1 upwards.
howToPlay: Click a counter, its button, or a focusable ring point to turn it. Use Shuffle to scramble the counters and Reset to start again.
---

Two rings and six small turns are enough to reorder seven counters in any way at all. But change the size of the rings and something surprising happens: some arrangements become impossible to reach.

## Six turns that move counters

The empty top place never moves. The upper and lower left counters spin the left set of places, the upper and lower right ones spin the right set, and the two crossings turn *every* counter at once. Following the applet, call the left turn `a`, the right turn `b` and the turn of everything `c`. Each is a [permutation](wiki:Permutation): it moves each counter to a new place without changing any counter. Every move has an opposite move, so you can always undo a turn.

## A swap hiding in a long word

Extra turns can do something no single turn can: swap just two counters. The page uses the words

> `n = aab<sup>-1</sup>aab<sup>-1</sup>aabaab = (1)(2 4)(3)(5)(6 7)`
> `m = (aab)<sup>5</sup> = (1 3)(2)(4)(5)(6)(7)`

Turning everything by one place changes `m` into `(2 4)`, so `ncmc<sup>-1</sup>` is just `(6 7)`. Moving that pair around by powers of `c` swaps any neighbouring pair, and moving a chosen pair into those two places and back swaps any pair at all. Since a [transposition](wiki:Permutation) can put each counter in its own place, seven counters can always be solved. A search of all `7! = 5040` arrangements confirms the claim. The Cycles box uses the applet's own convention: it prints the [cycles](wiki:Cycle_(mathematics)) of the counters while treating the highest counter as the empty place.

## When size changes the answer

Let each ring hold `n + 2` places including the empty one, for `2(n + 1)` places in all; here `n = 3`. When `n` is even the shared places split the rings into a [bipartite graph](wiki:Bipartite_graph), so every turn preserves [parity](wiki:Parity_(mathematics)) and only half the arrangements are reachable. With 5 counters that is 60 of 120; with 9 counters 181440 of 362880. When `n` is odd, as with 7 counters, an odd turn is available and all arrangements are reachable. The Cheat button swaps just two counters, so at an even size it creates an arrangement that no amount of turning can fix.

:::tip
Try Cheat at 7 counters and then undo it; now try Cheat at 5 counters and see whether you can put counter 1 back.
:::
