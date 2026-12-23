---
game: "Compare three ways a computer's work can grow as a puzzle gets bigger, and find where each one becomes impossible."
howToPlay: Slide the size to make the puzzle bigger, and change the power to see the middle curve bend.
---

A headline that says "quasi-polynomial quantum algorithm" is a claim about how fast work grows. This page puts the three usual kinds of growth side by side, and measures them by the number of digits in the step count, a [logarithmic scale](wiki:Logarithmic_scale), because otherwise one curve leaves the page at once.

## Polynomial and exponential

A [polynomial-time](wiki:Time_complexity) method takes about `n³` steps (or `n` to some other fixed power): doubling the size multiplies the work by 8. That is "easy" in complexity theory. An exponential method takes about `2ⁿ` steps: adding just one to the size doubles the work. The best known attacks on lattice cryptography, classical or quantum, are exponential in the dimension, which is a few hundred for ML-KEM.

## In between

A quasi-polynomial takes `2<sup>(log₂ n)<sup>c</sup></sup>` steps. With `c = 1` it is just `n`, a polynomial. With `c = 2` it is `n<sup>log₂ n</sup>`: a power of `n` whose exponent creeps up slowly. It always ends up far below any exponential, but for small sizes it can be larger than a polynomial with a big power. At `n = 512` and `c = 2` it is `2⁸¹` steps, still out of reach, while `2⁵¹²` is unimaginable.

## What a quasi-polynomial attack would mean

The dashed line marks about 10<sup>36</sup> steps, a billion billion steps a second for the age of the universe. If an algorithm for the lattices behind ML-KEM really ran in quasi-polynomial time, then as the dimension grows its cost would stay ever further below the exponential curve, so making the keys bigger would buy much less safety. That is why such claims are checked closely: which problem the algorithm solves, for which lattices, how good its answers are, and what the hidden constants are. Results for special lattices (integral ones, or small-rank modules) do not automatically carry over to the ones in use.

:::tip
Set the power to 2 and find the size where the quasi-polynomial overtakes n³. Then find where it crosses the universe line.
:::
