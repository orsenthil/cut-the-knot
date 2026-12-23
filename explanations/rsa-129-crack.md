---
game: "Break weak RSA keys across three cryptanalysis levels: shared primes, Fermat's close-primes trap, and the congruence of squares that factored RSA-129."
howToPlay: Pick a level, uncover the hidden prime factor before your strikes or steps run out, and split the modulus `n`.
---

RSA security rests on a simple asymmetry: multiplying two large primes `p · q = n` takes microseconds, while recovering `p` and `q` from `n` is hard. Yet careless key generation or clever algebra can collapse that wall.

## Two real-world key blunders

In 2012, researchers scanned millions of public TLS and SSH keys across the internet and found thousands that shared a prime factor because embedded devices booted with weak randomness. Factoring a single modulus alone is hard, but comparing two moduli `n₁ = p·q₁` and `n₂ = p·q₂` with Euclid's algorithm computes `gcd(n₁, n₂) = p` in a flash, shattering both keys at once.

## Fermat's difference of squares

Every odd composite `n = p·q` can be written as a difference of two squares:

> `n = a² − b² = (a − b)(a + b)`, where `a = (p + q) / 2` and `b = (q − p) / 2`.

[Fermat's factorization method](wiki:Fermat's_factorization_method) starts at `a = ⌈√n⌉` and steps upward until `a² − n` is a perfect square `b²`. When `p` and `q` are chosen too close together, `a` sits right next to `√n` and the key falls in a handful of steps.

## Congruence of squares and RSA-129 in 1994

When primes are far apart, Fermat's search is too slow. Instead, modern factoring algorithms like the [quadratic sieve](wiki:Quadratic_sieve) search for many numbers `xᵢ` whose squares leave small, smooth remainders `xᵢ² ≡ yᵢ (mod n)` that factor completely over a small prime base. Multiplying a subset of rows whose prime exponents all sum to **even** numbers creates a congruence of squares `X² ≡ Y² (mod n)`, so `n` divides `(X − Y)(X + Y)`. Whenever `X ≢ ±Y (mod n)`, `gcd(|X − Y|, n)` reveals a non-trivial factor! In April 1994, 600 volunteers pooled eight months of spare computer time using this exact method to factor the 129-digit [RSA-129](wiki:RSA-129) challenge from Martin Gardner's 1977 column, decrypting its secret message: `THE MAGIC WORDS ARE SQUEAMISH OSSIFRAGE`.

:::tip
In Level 3, notice that some even-exponent subsets give a trivial congruence `X ≡ ±Y (mod n)`. That happens about half the time for random combinations, which is why sieves collect extra relations.
:::
