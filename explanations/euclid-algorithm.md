---
game: Two numbers are divided again and again, bigger by smaller and then smaller by what is left, until nothing is left; there is nothing to win or lose.
howToPlay: Press a digit of either number to raise it, or select it and type a digit, and watch the divisions change.
---

[Euclid&rsquo;s algorithm](wiki:Euclidean_algorithm) finds the greatest common divisor of two numbers without factoring either.

## Why it works

If `N = M·s + R`, then a common divisor of `N` and `M` divides `R`, and a common divisor of `M` and `R` divides `N`, so `gcd(N, M) = gcd(M, R)`. (The page says any pair of the three works; that is too strong. In `8 = 3×2 + 2` the numbers 8 and 2 share the divisor 2, but 3 does not have it. Only the two pairs above are needed.) Take `R` to be the remainder, which is less than `M`, and the problem has become one with smaller numbers. The remainders shrink and cannot go on for ever, so one of them is 0, and the last divisor is the gcd. The logic test checked both facts for every `N` up to 120, and found that counterexample and the gcd against trial division for every pair of numbers up to 400.

## How long can it take?

The steps are shorter than you might fear: never more than five times the number of digits of the smaller number ([Lam&eacute;&rsquo;s theorem](wiki:Lam%C3%A9%27s_theorem)). The test checked it for every pair up to 1,500. The worst case is always a pair of consecutive [Fibonacci numbers](wiki:Fibonacci_sequence) such as 89 and 55, where every quotient is 1. Try those.

With <i>Autonomous digits</i> a digit goes up by one by itself, so raising the 9 in 19 gives 10; without it the whole number goes up by the digit's place value, giving 20. If the first number is smaller, the two are swapped, and with a 0 there is no gcd to find, so the page shows <i>?</i>.

:::tip
Make the numbers 89 and 55, then 88 and 55. Which takes more steps?
:::
