---
game: Poles stand in a row, and shuttles slide between two poles. Together the shuttles shuffle the numbers on top of the poles.
howToPlay: Press a dot on one pole, then a dot at the same height on another pole, to put a shuttle there. Press a number to follow its slide down.
---

Each shuttle between poles `a` and `b` swaps two numbers: it is a [transposition](wiki:Transposition_(mathematics)) `(a b)`. The whole row of shuttles, read from the top, is the product of those swaps.

## Following a slide

Start at the top of a pole and slide down. At each shuttle that touches your pole, cross to its other end and go on down. Where you end up is where your number goes. The test compared sliding with carrying the numbers down and swapping at every shuttle, for all 12,000 or so placements of up to 4 shuttles on 4 poles, and the result was always a permutation, always the same.

## Every shuffle can be built

Every permutation is a product of cycles, and a cycle of length `k` is a product of `k-1` transpositions. So a permutation with `c` cycles (counting fixed numbers) needs `N - c` shuttles, never more than `N - 1`. The test built every permutation of up to 6 poles this way, and checked that no placement of `k` shuttles makes anything that needs more than `k`.

## Even or odd

A permutation can be made from different numbers of shuttles, but the [parity](wiki:Parity_of_a_permutation) of that number is fixed: even permutations always take an even number, odd ones an odd number. The test confirmed it on every placement.

:::tip
Try to make the shuffle 2 3 1 with different numbers of shuttles. Can you do it with 3? With 4?
:::
