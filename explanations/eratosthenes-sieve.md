---
game: Cross out numbers until only the prime numbers are left, the ones that only 1 and themselves divide; there is nothing to win or lose.
howToPlay: Press the big button to keep the number on it and cross out its other multiples, again and again until it turns off. Change the last number of the grid to try a bigger or smaller list.
---

The [sieve of Eratosthenes](wiki:Sieve_of_Eratosthenes) collects [prime numbers](wiki:Prime_number) without ever dividing. It is named after Eratosthenes of Cyrene, the librarian at Alexandria who also measured the size of the Earth. The surprise is how early it can stop: for the numbers up to 100, four steps settle all of them.

## What one step does

Write the whole numbers from 1 to `N` and cross out 1, which is not a prime. The first number that is neither boxed nor crossed cannot be a multiple of any smaller prime, or it would have been crossed already. So it is a prime. Box it, and cross out its other multiples by counting on: `2p, 3p, 4p, &hellip;`. Each of those is a [composite number](wiki:Composite_number). The grid goes up to `N` and includes it.

## Why you can stop at the square root

If a composite number `A` is written as `a &times; b`, then `a` and `b` cannot both be bigger than `&radic;A`, or their product would be bigger than `A`. So `A` has a prime factor no bigger than `&radic;A`, and so no bigger than `&radic;N`. Once the number on the button is past `&radic;N`, every composite number has been crossed out, and everything left over can be boxed at once.

The original page says that *any* prime factor of `A` cannot exceed `&radic;A`. That is not so: `10 = 2 &times; 5`, and 5 is bigger than `&radic;10`. What is true, and all the sieve needs, is that the *smallest* prime factor cannot exceed it.

## Work that could be skipped

The same argument shows that a step with `p` never finds anything new below `p &times; p`: a smaller multiple `k &times; p` has `k &lt; p` and was struck by a prime factor of `k`. Watch the shading at step 7 on a grid of 100: the only new strikes are 49, 77 and 91. Up to 1000 the sieve needs 11 steps, with the primes 2 to 31. Starting at `2p`, as here, makes 1549 strikes; starting at `p &times; p` would make 1411.

## How many primes are left

There are 25 primes up to 100 and 168 up to 1000: ten times as many numbers, but less than seven times as many primes. They thin out. The [number of primes up to `N`](wiki:Prime-counting_function) is roughly `N / ln N` when `N` is large, a fact that was proved only in 1896.

:::tip
Set the grid to 120, then 121. How many steps does each need, and which single number makes the difference?
:::
