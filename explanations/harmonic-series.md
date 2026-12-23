---
game: Add 1 + 1/2 + 1/3 + 1/4 + … forever. Does it ever stop growing?
howToPlay: Slide to add more and more terms. The purple line is the sum; the dashed line is a staircase that is always below it.
---

The terms 1, 1/2, 1/3, … get as small as you like, so it is tempting to think the sum must settle down. It does not.

## Oresme's grouping

Around 1350 Nicole Oresme grouped the terms: `1/3 + 1/4 &gt; 1/4 + 1/4 = 1/2`, `1/5 + … + 1/8 &gt; 4 · 1/8 = 1/2`, and so on. The block from `2^(k−1)+1` to `2^k` has `2^(k−1)` terms, each at least `1/2^k`, so it adds at least ½. Therefore `H(2^k) ≥ 1 + k/2`, which has no upper limit. The logic test checked every block up to `k = 19`, and that `H(n)` is never a whole number for `2 ≤ n ≤ 300`, using exact fractions.

## Slowly, like a logarithm

Each doubling of `n` adds about `ln 2 ≈ 0.69`, because `H(n)` is close to `ln n + γ` where `γ = 0.5772…` is [Euler's constant](wiki:Euler–Mascheroni_constant). The test confirmed the gap stays between `1/(2n+2)` and `1/(2n)` up to a million. That is why 12,367 terms are needed to pass 10 and a million only reach 14.39.

## The pole of the zeta function

The sum `1 + 2^−s + 3^−s + …` is the [zeta function](wiki:Riemann_zeta_function) for `s &gt; 1`. At `s = 1` it is the harmonic series, so ζ(s) blows up as `s` comes down to 1, like `1/(s − 1)`. This is the only place the function is infinite, and Euler's product turns it into the fact that there are infinitely many primes. The [Riemann Hypothesis](wiki:Riemann_hypothesis) is about where ζ is zero; this page is about where it is infinite.

:::tip
Which takes longer: going from 10 terms to 100, or from 100 to 1,000? Compare how far the line rises.
:::
