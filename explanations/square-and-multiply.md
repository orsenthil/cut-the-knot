---
game: Reach the target exponent *e* to compute *M<sup>e</sup>* mod *n* within the move budget without overshooting.
howToPlay: Start at exponent 1 and click **Square** (doubles the exponent) or **Multiply by M** (adds 1 to the exponent). You can also press <kbd>S</kbd>, <kbd>M</kbd>, or <kbd>U</kbd> to square, multiply, or undo.
---

Multiplying `920` by itself `17` times is already tedious, and multiplying `948` by itself `157` times directly would produce a 468-digit monster. [Exponentiation by squaring](wiki:Exponentiation_by_squaring) turns both into short ladders that take 5 and 11 steps.

## Reading the exponent in binary

Write the current exponent `k` in [binary](wiki:Binary_number). Squaring replaces `k` with `2k`, which appends a `0` bit on the right. Multiplying by `M` right after a square replaces `2k` with `2k + 1`, flipping that new bit to `1`. Starting from `k = 1`, every bit of the target exponent `e` after its leading `1` tells you what to do next: a `0` bit needs one Square, and a `1` bit needs a Square followed by a Multiply.

> par(e) = ⌊log₂ e⌋ + popcount(e) − 1

For `e = 17 = 10001₂`, there are four bits after the leading `1` and only one of them is `1`, so par is `4 + 1 = 5`. For `e = 157 = 10011101₂`, seven bits follow the leading `1` and four of them are `1`, so par is `7 + 4 = 11`. Because the only moves are `2k` and `k + 1`, this binary count is the exact minimum for every `e ≥ 1`.

## Why numbers never blow up mod n

In [modular exponentiation](wiki:Modular_exponentiation), remainders commute with multiplication: `(a · b) mod n = ((a mod n)(b mod n)) mod n`. Reducing modulo `n` after every single Square or Multiply keeps every intermediate value strictly below `n`, so the largest product you ever form is at most `(n − 1)²`. Even though `920¹⁷` has 51 digits and `948¹⁵⁷` has 468 digits, every number in Gardner's puzzles stays under `2773`.

## From Egyptian doubling to 100-digit RSA keys

Doubling-and-adding appears in the Rhind Papyrus from ancient Egypt and in Pingala's *Chandahshastra* for counting poetic meters. The very same trick makes [RSA cryptography](wiki:RSA_(cryptosystem)) practical. In Martin Gardner's August 1977 *Scientific American* column introducing RSA, the toy key has modulus `n = 47 × 59 = 2773`, public exponent `e = 17`, and private exponent `d = 157`: encrypting `920` gives `920¹⁷ mod 2773 = 948`, and decrypting gives `948¹⁵⁷ mod 2773 = 920`. Modern 2048-bit RSA keys have exponents larger than `10⁶⁰⁰`, yet square-and-multiply evaluates them in around 3,000 steps — a few milliseconds on a phone.

:::tip
Try Gardner's encrypt (`920¹⁷ mod 2773`) and note the final answer `948`. Then switch to Gardner's decrypt (`948¹⁵⁷ mod 2773`) and watch `920` reappear after 11 steps.
:::
