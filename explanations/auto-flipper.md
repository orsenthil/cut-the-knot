---
game: A stack of numbered pancakes keeps turning over until pancake 1 ends up on top, and then it stops.
howToPlay: Press *One flip* to turn over as many top pancakes as the number on the top one. You can also press a pancake to flip a stack, or choose a different number of pancakes.
---

The surprising thing is that nobody chooses anything: the top pancake tells the machine how many to flip, yet the pile always comes to rest. Why can it not go on forever?

## Only finitely many piles

A stack is just an ordering of the numbers 1 to N: a [permutation](wiki:Permutation). There are `N!` of them, which is huge but finite. The logic test checks this count for N up to 8 — 6, 24, 120, 720, 5040, 40320 stacks — and it matches the [factorial](wiki:Factorial). If the flipping never stopped, some pile would have to appear a second time.

## Where the top pancake lands

If M is on top, the machine flips M pancakes. The top spot travels to the far end of that prefix, so pancake M ends up `M` places from the top. This was checked for *every* stack of 3 to 8 pancakes, not just a few examples. To move a pancake sitting M-th from the top, you would have to flip at least M pancakes, and the flip length is always the number on the top pancake.

## Why it stops

Each pile has exactly one next pile, so the piles form paths that can only end at a [fixed point](wiki:Fixed_point_(mathematics)): a stack with 1 on top, because flipping one pancake changes nothing. The original page argues that a repeating loop is impossible: in a loop, take the largest-numbered pancake that changes place. Once it reaches its own spot it cannot be moved again, since moving it would need a larger number on top — but no larger number ever moves in that loop. The logic test followed all 40,000-plus stacks of 3 to 8 pancakes to their end: every one stops, and none repeats a pile on the way.

## A careful reading of "once in place"

That last step is about the *largest* pancake that moves in the hypothetical loop; it is not true of every pancake in an ordinary run. Starting from `3, 4, 2, 1`, pancake 3 reaches its own place after the first flip, then is pushed out by a later flip of 4. The largest mover here is 4, and it does settle at the bottom and stay. So the page's claim is honest for the pancake its proof picks out, but a smaller pancake can be displaced by a bigger flip.

:::tip
Try each number of pancakes from 3 to 16 and watch the last few flips. Does the stack have to be sorted when it stops, or is 1 on top enough?
:::
