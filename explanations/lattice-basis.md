---
game: Two arrows make a grid of dots; make both arrows as short as they can be without changing the dots.
howToPlay: Press a button to add one arrow to the other, or take one away from the other. Try to finish in the fewest moves.
---

This page starts a path towards [lattice-based cryptography](wiki:Lattice-based_cryptography), the kind of encryption chosen to survive quantum computers. Its security rests on one question that is easy on this page and seems hopeless in a few hundred dimensions: given some arrows, find the shortest ones.

## One lattice, many bases

The dots `i·a + j·b`, for all whole numbers `i` and `j`, form a [lattice](wiki:Lattice_(group)), and `a, b` is a basis of it. Every move can be undone (`a + b` then `− b`), so the old arrows can always be rebuilt from the new ones: the dots never change. The shaded parallelogram changes shape, but never its area `|a<sub>x</sub>b<sub>y</sub> − a<sub>y</sub>b<sub>x</sub>|`, the [determinant](wiki:Determinant). It is the area each dot "owns".

## Euclid's algorithm with arrows

Lagrange and Gauss showed how to win in two dimensions: keep taking the shorter arrow from the longer one (or adding it, if they point apart) while that makes it shorter. It is [Euclid's algorithm](wiki:Euclidean_algorithm) for the gcd, done with vectors instead of numbers. The Hint button makes exactly that move. The logic test checked every puzzle by searching all short move sequences, and following the hint always finishes in par, the fewest moves possible.

## Why it gets hard

The end result is a [reduced basis](wiki:Lattice_reduction): its shorter arrow is the shortest dot that is not the origin. In 2 dimensions the greedy method always works. In `n` dimensions the best known methods (the LLL algorithm and its successors) only find arrows that are short-ish, and finding the truly shortest one takes time that grows exponentially with `n`. Encryption such as ML-KEM hides its key in a lattice of about 500 to 1000 dimensions, handing out only long, skinny arrows.

:::tip
Watch the shaded parallelogram as you play: it gets squarer, never bigger or smaller. Can you see why a square-ish cell means short arrows?
:::
