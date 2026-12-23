---
game: Break two numbers into prime factors and use them to build their greatest common divisor and least common multiple.
howToPlay: "Press \"New problem\" for two numbers, then click a factor in a tree to see how it splits."
---

Multiply the prime factors of two numbers in different ways and you get both their greatest common divisor and their least common multiple.

## Prime factors as a multiset

A number like 20 becomes the multiset `{2, 2, 5}` of its [prime factors](wiki:Prime_factor) — a multiset allows repeats. The [greatest common divisor](wiki:Greatest_common_divisor) keeps the smaller multiplicity of each prime; the [least common multiple](wiki:Least_common_multiple) keeps the larger. For 20 = {2, 2, 5} and 350 = {2, 5, 5, 7} that gives gcd = {2, 5} = 10 and lcm = {2, 2, 5, 5, 7} = 700.

## Why the product identity holds

For every prime, the exponent in the gcd is `min(a, b)` and in the lcm it is `max(a, b)`. Since `min + max = a + b`, the exponents in `gcd × lcm` match those in `N × M`, so `N·M = gcd·lcm`. The logic test checks this on all 3,481 pairs up to 60 and confirms the gcd agrees with Euclid's algorithm on all 40,000 pairs up to 200.

:::tip
Find two numbers with no common prime besides 1. What are their gcd and lcm?
:::
