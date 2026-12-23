---
game: Shrink the two live equations until a remainder reaches 1 to forge the secret unlocking key.
howToPlay: Subtract copies of the smaller row from the larger row without going below zero, or enter the key directly if you spot it.
---

In Martin Gardner's August 1977 *Scientific American* column introducing RSA, Rivest, Shamir, and Adleman publish a public lock `(n, e)` while keeping the private unlocking exponent `d` secret. Turning `e` into `d` is the exact step you just played: finding a [modular multiplicative inverse](wiki:Modular_multiplicative_inverse) with the [Extended Euclidean Algorithm](wiki:Extended_Euclidean_algorithm).

## The equation e·d ≡ 1 (mod φ)

When the modulus is a product of two distinct primes `n = p·q`, Euler's totient is `φ(n) = (p − 1)(q − 1)`. By Euler's theorem (and the Chinese Remainder Theorem for multiples of `p` or `q`), raising any message `M` to the power `e` and then to the power `d` gives `M` back whenever:

> `e · d ≡ 1 (mod φ(n))` &nbsp;&hArr;&nbsp; `e · d + φ(n) · k = 1` for some integer `k`.

Such a `d` exists precisely when `gcd(e, φ(n)) = 1`. In Gardner's worked example, `p = 47`, `q = 59`, `n = 2773`, `φ = 2668`, and `e = 17`; the unique inverse in `1..2667` is `d = 157` because `17 · 157 = 2669 = 1 · 2668 + 1`.

## Carrying Bézout coefficients through Euclid's steps

Every row in the game is a triple `(r, c<sub>e</sub>, c<sub>φ</sub>)` that obeys the invariant `r = c<sub>e</sub>·e + c<sub>φ</sub>·φ`. We start with two trivial truths: `φ = 0·e + 1·φ` and `e = 1·e + 0·φ`. Subtracting `q` copies of one row from the other subtracts `q` copies of each coefficient too, so the equation stays true automatically at every step. Using the exact quotient `q = ⌊r<sub>large</sub> / r<sub>small</sub>⌋` finishes in at most `O(log φ)` steps — just 2 steps for Gardner's 1977 key and 3 steps for the `n = 3233` challenge. When a row hits `r = 1`, its coefficient `c<sub>e</sub>` satisfies `c<sub>e</sub>·e ≡ 1 (mod φ)`; if `c<sub>e</sub>` is negative (like `−367` in the challenge), adding `φ` lands on the positive key `d = 2753`.

## Why only the keymaker can run this

The Extended Euclidean Algorithm is blazingly fast — even for 2048-bit RSA numbers it takes a tiny fraction of a millisecond. So why can't an eavesdropper run the same two rows and forge `d`? Because Row A starts with `φ(n) = (p − 1)(q − 1)`, and anyone who knows both `n` and `φ(n)` can immediately recover `p` and `q` from the quadratic `x² − (n − φ + 1)x + n = 0`. The public only sees `(n, e)`; without factoring `n` to find `φ(n)`, they cannot even write down Row A.

:::tip
Try the **Challenge (n = 3233)** puzzle using only **Subtract ×Max**: watch how the final row produces a negative coefficient `−367` that wraps around modulo `3120` to become `d = 2753`.
:::
