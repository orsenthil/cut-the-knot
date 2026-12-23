---
game: Cross out numbers the way the lucky sieve does, and see which ones survive.
howToPlay: "Press \"One step\" to cross out every 2nd, then every 3rd, then every 7th number still in the list. Change the table dimension to make the table bigger or smaller."
---

Write the numbers 1 to N in a square. Cross out every second one. The first number left after 1 is 3, so cross out every third one still there. The next survivor is 7, so cross out every seventh. Keep going: the numbers that are never crossed out are called *lucky*.

## A sieve that only counts

The [sieve of Eratosthenes](wiki:Sieve_of_Eratosthenes) crosses out multiples of a prime: it uses multiplication. This sieve only uses *position*: after the evens are gone the list is 1, 3, 5, 7, 9, …, and "every third" means the 3rd, 6th, 9th, … entry of that list, not the multiples of 3. The numbers 5 and 11 go, not 6 and 9. That is why 3 is kept while 5 is not. Counting out every m-th entry of a shrinking list is the move from the [Josephus problem](wiki:Josephus_problem), repeated with the next survivor as the new m.

## How many survive?

When the step number is `m`, the list keeps `m − 1` of every `m` entries, so its length is multiplied by `(m − 1) / m`. After steps 2, 3, 7, 9, 13, … the count of survivors up to N is about

> `N × 1/2 × 2/3 × 6/7 × 8/9 × 12/13 × …`

The product shrinks slowly, and the count of lucky numbers up to N is believed to grow like `N / log N`, just like the count of primes. The logic test does not assume any of that: for every table size 2 to 30 it checks the survivors against the standard lucky-number sequence, [OEIS A000959](wiki:Lucky_number) (1, 3, 7, 9, 13, 15, 21, 25, …).

## Lucky numbers and primes

The definition of a [prime](wiki:Prime_number) is about multiplication, while the lucky numbers come from pure counting, yet the two sequences look alike: the same rough density, and even [twin pairs](wiki:Twin_prime) two apart, such as 7 and 9, 13 and 15, 31 and 33, 49 and 51. The cut-the-knot page says their distribution obeys the same law as the primes' and that the same is true of the twin pairs. That similarity is an observation and a conjecture, not a theorem; what the test does check is that no even number is lucky and that twin pairs keep appearing up to 900.

## The table size only says how far to look

A bigger table does not change which numbers are lucky: it only sieves further. The test runs the sieve for every dimension from 2 to 30 (N from 4 to 900) and checks that the lucky numbers up to N are always the start of the same sequence, with the same step numbers 2, 3, 7, 9, 13, … read from the applet's own method.

:::tip
Set the table dimension to 30 and press Finish: 139 numbers are ringed. How many primes are there below 900?
:::
