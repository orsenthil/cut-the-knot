---
game: On a composite clock *n* = *p* &times; *q*, find a safe lock exponent *e* that scrambles every live spoke with zero collisions before three strikes.
howToPlay: Pick a clock, optionally count its live spokes &phi;(*n*), and test exponents *e* &mdash; or switch to Trace Power Orbits and click any live spoke to watch its powers loop back to 1.
---

In August 1977, Martin Gardner introduced the world to RSA public-key encryption in his *Scientific American* column. Behind RSA's padlock sits a quiet modular clock: everyone sees the rim of `n = p &middot; q` hours, but powers of numbers actually run on a smaller hidden clock of length `&phi;(n) = (p &minus; 1)(q &minus; 1)`.

## Live spokes and Euler's totient

Not every number on a composite clock `n = p &middot; q` can play the power game. Multiples of `p` or `q` (including `0`) are *dead spokes*: they share a factor with `n`, so their powers can never reach `1`. Removing the `q` multiples of `p` and the `p` multiples of `q` (adding back `0`, which was removed twice) leaves exactly `n &minus; p &minus; q + 1 = (p &minus; 1)(q &minus; 1)` coprime numbers &mdash; the live spokes. This count is [Euler's totient function](wiki:Euler's_totient_function) `&phi;(n)`. On the 15-hour clock (`3 &times; 5`), 7 spokes are dead and `&phi;(15) = 2 &times; 4 = 8` spokes are live.

## Why every orbit divides &phi;(n)

Pick any live spoke `a` and keep multiplying by `a` modulo `n`. Because multiplication by `a` shuffles the `&phi;(n)` live spokes without ever losing one, the sequence `a<sup>1</sup>, a<sup>2</sup>, a<sup>3</sup>, &hellip;` must eventually return to `1`. By [Euler's theorem](wiki:Euler's_theorem), every live spoke satisfies:

> `a<sup>&phi;(n)</sup> &equiv; 1 (mod n)`

That means the length of every spoke's cycle &mdash; its multiplicative order &mdash; always divides `&phi;(n)`. On `n = 15`, every live spoke returns to `1` in 1, 2, or 4 steps, and all of those divide `&phi;(15) = 8`. Notice that `15` has no spoke of length 8 because the hidden clock is really two smaller gears of sizes `p &minus; 1 = 2` and `q &minus; 1 = 4` turning side by side.

## Why gcd(e, &phi;(n)) = 1 prevents collisions

Encrypting a message `x` in RSA means raising it to a public lock exponent `e`: `x &rarr; x<sup>e</sup> mod n`. For the recipient to unlock the message uniquely, no two live spokes may land on the same ciphertext. Whenever `e` shares a factor `g &gt; 1` with `&phi;(n)`, different spokes collapse onto the same target &mdash; for instance on `n = 15` with `e = 2`, both `2<sup>2</sup> = 4` and `7<sup>2</sup> = 49 &equiv; 4` land on `4`, destroying information. When `gcd(e, &phi;(n)) = 1`, the map is a clean bijection over all live spokes, and only someone who knows the factors `p` and `q` can compute `&phi;(n)` and find the matching private key `d` with `e &middot; d &equiv; 1 (mod &phi;(n))` so that `(x<sup>e</sup>)<sup>d</sup> &equiv; x (mod n)`.

:::tip
Switch to Trace Power Orbits on `n = 35` (`&phi;(35) = 24`) and find a spoke whose orbit has length 12, then check why no spoke reaches length 24.
:::
