---
game: Six odd numbers are up for inspection &mdash; some are genuine primes, some are ordinary composites, and some are sneaky Carmichael impostors. Classify all six with at most one mistake to win.
howToPlay: Pick a candidate, run Fermat or Strong witness tests with different bases, then mark it Prime or Composite.
---

To build an RSA key, Rivest, Shamir, and Adleman needed two huge primes &mdash; 100 digits or more &mdash; without ever trying to divide by every smaller number. As Martin Gardner explained in his August 1977 column, you do not need to factor a number to prove it is composite: you only need one witness that catches it breaking a law every prime obeys.

## Fermat's quick sieve

By Fermat's Little Theorem, every prime `p` satisfies `a<sup>p&minus;1</sup> &equiv; 1 (mod p)` for every base `a` not divisible by `p`. The [Fermat primality test](wiki:Fermat_primality_test) computes `a<sup>n&minus;1</sup> mod n` by repeated squaring in just a handful of multiplications. If the remainder is anything other than `1`, then `a` is a Fermat witness proving `n` is composite &mdash; even though we never found a factor! One base is not enough, though: `341 = 11 &times; 31` fools base `2` because `2<sup>340</sup> &equiv; 1 (mod 341)`, yet base `3` gives `3<sup>340</sup> &equiv; 56 (mod 341)` and catches it at once.

## Carmichael numbers: the perfect Fermat impostors

Worse than `341` are the [Carmichael numbers](wiki:Carmichael_number) &mdash; composite numbers that pass Fermat's test for *every* base `a` coprime to `n`. The smallest is `561 = 3 &times; 11 &times; 17`, followed by `1105 = 5 &times; 13 &times; 17` and `1729 = 7 &times; 13 &times; 19`. By Korselt's criterion, each is square-free and every prime factor `p` has `(p &minus; 1)` dividing `(n &minus; 1)`: for `561`, `2`, `10`, and `16` all divide `560`. No matter how many coprime Fermat bases you pick, a Carmichael number will always return `1`.

## Unmasking impostors with square roots of 1

The [Miller&ndash;Rabin primality test](wiki:Miller–Rabin_primality_test) strengthens Fermat using a second law of primes: modulo a prime `p`, the only square roots of `1` are `+1` and `&minus;1` (that is, `p &minus; 1`). Write `n &minus; 1 = 2<sup>s</sup> &middot; d` with `d` odd, and watch the squaring chain `a<sup>d</sup>, a<sup>2d</sup>, &hellip;, a<sup>n&minus;1</sup> (mod n)`. For `561` with `a = 2`, `560 = 2<sup>4</sup> &middot; 35` gives `263 &rarr; 166 &rarr; 67 &rarr; 1 &rarr; 1`: `67<sup>2</sup> &equiv; 1 (mod 561)` even though `67 &not;&equiv; &plusmn;1`! That nontrivial square root of `1` immediately unmasks `561` (and `gcd(67 &minus; 1, 561) = 33` even splits it). There are no "strong Carmichael numbers": for *every* odd composite `n`, at least three-quarters of all bases are strong witnesses, so 40 random tests leave less than a `4<sup>&minus;40</sup> &lt; 10<sup>&minus;24</sup>` chance of being fooled.

:::tip
Try `1729` in batch 1: Fermat passes for bases `2`, `3`, and `5` (all coprime to `1729`), yet the Strong test with `a = 2` unmasks it on the very first try.
:::
