---
game: Place pairs of numbers so the gap between matching copies has the right size.
howToPlay: Choose the sequence type and the ranges, then read off the arrangement the solver finds.
---

A child's row of coloured cubes turned into a question that has kept mathematicians busy for decades.

## Two spacing rules

In a Langford sequence the copies of k are k + 1 places apart, as in `41312432`; in a Skolem sequence they are k places apart, as in `42324311`. With one empty cell just before the end you get a hooked sequence such as `121*2`.

## When solutions exist

A perfect Langford sequence exists exactly when n is 0 or 3 modulo 4; a Skolem sequence when n is 0 or 1 modulo 4. The necessity comes from adding the positions of all copies in two ways: the sum of first positions must be an integer, forcing `(3n² − n)/4` or `(3n² + n)/4` to be whole. The logic test checks both congruences for n = 1 through 12 and validates every arrangement the search returns, including triples, other defects and holes.

:::tip
Try n = 3, then n = 4. What does the modulo-4 rule predict?
:::
