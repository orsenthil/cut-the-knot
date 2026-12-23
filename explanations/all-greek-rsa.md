---
game: "Lock and unlock secret messages with the exact RSA cipher from Martin Gardner's 1977 column, or crack an intercepted code as Eve."
howToPlay: Pick a mission below, tap blocks to raise them to the key power, and finish the transmission or decode the hidden message.
---

In August 1977, Martin Gardner introduced the world to [RSA](wiki:RSA_(cryptosystem)) in *Scientific American*. Rather than starting with a 129-digit challenge number, he walked readers through a pocket-sized cipher on the phrase `ITS ALL GREEK TO ME` so anyone with a calculator could see a public-key lock snap shut and open again.

## Turning letters into blocks

RSA only encrypts numbers, so letters must first become digits. Gardner assigned two digits to each symbol: `space = 00`, `A = 01`, `B = 02`, up to `Z = 26`. Packing two letters into one block gives a 4-digit integer between `0000` and `2626`. An odd-length phrase like `ITS ALL GREEK TO ME` (19 characters) gets a trailing space so the last block is `E␣ → 0500`, producing ten blocks starting with `IT → 0920`.

## Gardner's 1977 key: 2773 = 47 × 59

Pick two primes `p = 47` and `q = 59`. Their product is the public modulus `n = 47 × 59 = 2773`, and Euler's totient is `φ(n) = (47 − 1)(59 − 1) = 46 × 58 = 2668`. With public exponent `e = 17`, the private key is its modular inverse `d = 157`, because `17 × 157 = 2669 = 1 × 2668 + 1 ≡ 1 (mod 2668)`. Encryption and decryption both use [modular exponentiation](wiki:Modular_exponentiation):

> `C = M<sup>17</sup> mod 2773` &nbsp;&nbsp;and&nbsp;&nbsp; `M = C<sup>157</sup> mod 2773`

For the first block `0920`, raising `920<sup>17</sup> mod 2773` gives `0948`, and raising `948<sup>157</sup> mod 2773` lands right back on `0920`. Anyone who knows `p` and `q` can compute `φ(n)` and `d` in seconds; that is why Eve wins Mission 3 as soon as she factors `n`.

## Why block size must stay below n

Arithmetic modulo `n` wraps every number into `0, 1, …, n − 1`. Because Gardner's modulus `2773` is larger than the biggest 2-letter block `ZZ = 2626`, every pair of letters has its own unique residue and decrypts without ambiguity. In Mission 3's smaller keys (`n = 391` and `n = 667`), a 2-letter block like `0920` would wrap around modulo `n` and lose information, so those dispatches pack just 1 letter (`00..26 &lt; n`) per block instead.

:::tip
Try Mission 1 with your own name, then switch to Mission 3 and factor `n = 391` and `n = 667` by testing primes near √n.
:::
