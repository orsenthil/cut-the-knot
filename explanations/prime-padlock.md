---
game: Two secret prime numbers were multiplied to lock a padlock; find a prime factor before your probes run out.
howToPlay: Pick or type a prime to divide into the lock number, follow the higher/lower hints, or switch to Forge a Lock to make your own.
---

The padlock in this game is a [trapdoor function](wiki:Trapdoor_function)—an operation that is effortless one way and painfully slow to reverse without the secret key. It is the foundation of [RSA encryption](wiki:RSA_(cryptosystem)), which still protects websites and messages today.

## The one-way trapdoor

Anyone can multiply two primes `p × q = n` in one quick step. For example, `47 × 59 = 2773`—the exact 4-digit example Martin Gardner used in 1977. Publishing `n` hands the world a locked padlock: anyone can snap a message shut using `n`, while only the person who knows the secret factors `p` and `q` can unlock it. Reversing the product is [integer factorization](wiki:Integer_factorization), and no fast classical shortcut is known.

## Why factoring blows up

If `n = p × q` with `p ≤ q`, then `p ≤ √n`, so [trial division](wiki:Trial_division) only ever needs to test primes up to `⌊√n⌋`. By the [prime number theorem](wiki:Prime_number_theorem), there are roughly `√n / ln(√n)` such primes. Each extra pair of digits in `n` multiplies `√n` by 10, so every 20 extra digits multiplies brute-force work by ten billion—while multiplying `p × q` barely slows down at all.

## Gardner's 1977 estimate vs. 1994

In August 1977, [Martin Gardner](wiki:Martin_Gardner) published a 129-digit padlock called [RSA-129](wiki:RSA-129) with a $100 prize, estimating it would take 40 quadrillion years to factor. In 1994, a better algorithm—the [quadratic sieve](wiki:Quadratic_sieve)—and about 600 volunteers over the early Internet cracked it in 8 months, decoding the secret phrase `THE MAGIC WORDS ARE SQUEAMISH OSSIFRAGE`. Modern RSA keys use 617 digits (2048 bits), far beyond classical factoring.

:::tip
Jump to the 4-digit tier and crack Gardner's `2773` by starting near the middle of the prime list. Then open Forge a Lock and compare `47 × 59` with `991 × 997`.
:::
