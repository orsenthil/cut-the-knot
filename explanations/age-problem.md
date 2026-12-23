---
game: "Make both lines true: the two shared numbers must add up to the top target and differ by the bottom target."
howToPlay: Press + or &minus; by a number, or click its right half to go up and its left half to go down. Press New Target for a fresh pair of targets.
---

There are 12 fruits in all, and there are 2 more apples than peaches. How many of each are there? The page opens with the answer in place: `7 + 5 = 12` and `7 &minus; 5 = 2`, so there are 7 apples and 5 peaches. Press New Target and the two numbers on the right change, and the puzzle begins again.

## Two lines, two unknowns

Call the larger number `x` and the smaller number `y`. The two facts become a [pair of equations](wiki:System_of_linear_equations): `x + y = 12` and `x &minus; y = 2`. Adding them gives `2x = 14`, so `x = 7`. Subtracting the second from the first gives `2y = 10`, so `y = 5`. In general, if the total is `T` and the difference is `D`, then the larger number is `(T + D) / 2` and the smaller number is `(T &minus; D) / 2`.

## When there is an answer

Some totals and differences cannot both be met by whole numbers. A total of 12 with a difference of 3 has no answer in [integers](wiki:Integer): `(12 + 3) / 2` is not a whole number. The reason is [parity](wiki:Parity_(mathematics)). If `T + D = 2x`, then `T + D` must be even, so `T` and `D` must have the same parity: both even or both odd. This is also enough. When they match, the two formulas above give integers, and they are the only pair that works. The &ldquo;no answer&rdquo; claim holds only for whole numbers: allowing halves, 12 and 3 would give 7.5 and 4.5, but half a peach is not a count of peaches.

## Counting numbers need a little more

Counts of fruit cannot be negative, so a counting answer needs more than matching parity. The difference must not be bigger than the total: `0 &le; D &le; T`. Then the formulas give `x &ge; y &ge; 0`, and both are whole numbers exactly when `T` and `D` have the same parity. The numbers on this page have no such floor, though: keep pressing &minus; and they go below zero, and a negative second number is written in brackets, as in `7 &minus; (&minus;1) = 8`. Negative answers can satisfy the two lines as integer equations, but they cannot be counts of fruit.

## Reading the signs

The signs tell you which way to move. Raising the first shared number by one raises both the sum and the difference by one. Raising the second shared number by one raises the sum by one and lowers the difference by one. So if the first line says `&gt;` and the second says `&lt;`, the second number wants to go down. One thing shared-number moves can never fix is a parity mismatch between the two targets: their parities do not change when a shared number moves. Change a target by one instead, and the mismatch disappears.

:::tip
Try a total of 12 and a difference of 3, and move only the two shared numbers. Both lines never become true at once. Then move one target by one.
:::
