---
game: Inspect five signed bank dispatches between Alice and Bob and stamp each one genuine or forged without making two mistakes.
howToPlay: "Apply Bob's private key and Alice's public key in the right order to unpack the seal, compare the result with the claimed message (and any audit memo), then press Accept or Reject."
---

In 1977, Martin Gardner showed readers of *Scientific American* that the same RSA trapdoor used to hide secrets also creates an unforgeable [digital signature](wiki:Digital_signature)—simply by using the keys in reverse.

## Signing in reverse

Alice's modulus is `n_A = 11 · 13 = 143` with `φ(143) = 10 · 12 = 120`. Her public exponent `e_A = 7` and private exponent `d_A = 103` satisfy `7 · 103 = 721 ≡ 1 (mod 120)`. To sign a message number `M`, Alice raises it to her *private* power:

> `S = M<sup>d_A</sup> mod n_A`

Anyone can check the signature with her public exponent: `S<sup>e_A</sup> ≡ M<sup>d_A · e_A</sup> ≡ M (mod n_A)`. Because only Alice knows `d_A`, no one else can produce an `S` that unpacks to a chosen `M`. If Mallory changes `M = 25` to `95` on the envelope, `38<sup>7</sup> mod 143` still returns `25 ≠ 95`.

## Secret and signed at once

What if Alice wants Bob—and only Bob—to read a signed contract? Bob's key has `n_B = 11 · 17 = 187`, `φ(187) = 160`, `e_B = 3`, and `d_B = 107` (since `3 · 107 = 321 ≡ 1 mod 160`). Notice that `n_A = 143 &lt; 187 = n_B`, so Alice's signature `S` always fits inside Bob's modulus without wrapping around. Alice signs first and locks second:

> `C = E_B(D_A(M)) = (M<sup>d_A</sup> mod 143)<sup>3</sup> mod 187`

Like nested envelopes, the outer lock must come off first: Bob computes `S = C<sup>107</sup> mod 187`, then verifies `S<sup>7</sup> mod 143 = M`. Applying Alice's public key first scrambles the packet because the two moduli `143` and `187` do not commute.

## The multiplicative trap and hashing

Plain "textbook" RSA has a subtle flaw: modular exponentiation respects multiplication. If Alice signs `M₁ = 7` (getting `S₁ = 123`) and `M₂ = 9` (getting `S₂ = 113`), then anyone can multiply the two signatures:

> `(S₁ · S₂)<sup>e_A</sup> ≡ S₁<sup>e_A</sup> · S₂<sup>e_A</sup> ≡ M₁ · M₂ (mod n_A)`

Here `(123 · 113) mod 143 = 28`, and `28<sup>7</sup> mod 143 = 63 = 7 · 9`—a valid signature for `63` forged without Alice's private key! Real systems block this completely by first passing the message through a [cryptographic hash function](wiki:Cryptographic_hash_function) `H(M)` and signing the padded hash instead, because `H(M₁) · H(M₂)` has no relation to `H(M₁ · M₂)`.

:::tip
On Dispatch 3, try clicking Alice's public key before Bob's private key to see the packet scramble—then press Reset packet and open the outer lock first.
:::
