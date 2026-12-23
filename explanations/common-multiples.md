---
game: Two rows of dots count by two different numbers; there is nothing to win or lose.
howToPlay: Drag the hollow dots, or type a number for P and Q. Look for the first blue dot sitting on the line.
---

The top row is what you say when you count by P, and the bottom row is what you say when you count by Q. Sometimes a number turns up in both rows. Those are the blue dots on the line, and the very first one has a special name.

## Numbers in both rows

A [multiple](wiki:Multiple_(mathematics)) of P is P times a whole number. At the start P = 2 and Q = 3, so the top row is 2, 4, 6, 8, ... and the bottom row is 3, 6, 9, 12, .... The numbers 6, 12, 18, ... appear in both, so they get blue dots. Formally the multiples of 5 also include −10, −5 and 0, and the multiples of −5 are the very same list; this picture keeps to positive numbers so that there is a first blue dot. That first blue dot, 6, is the [least common multiple](wiki:Least_common_multiple), written lcm(P, Q).

## Finding it without counting

The applet draws the first blue dot with one line of arithmetic. If you know the [greatest common divisor](wiki:Greatest_common_divisor) of P and Q, then

> `lcm(P, Q) = (P × Q) / gcd(P, Q)`

The gcd is found quickly by the [Euclidean algorithm](wiki:Euclidean_algorithm): keep replacing the larger number by the remainder until nothing is left over. The logic test compared this formula with the applet's own blue-dot calculation for every pair of dots from 1 to 50, and searched every smaller number to confirm the result really is the least number in both rows.

## When one dot is a multiple of the other

Try P = 4 and Q = 12. The first blue dot lands on 12, which is Q itself. This is Theorem 1 on the original page: `lcm(P, Q) = Q` exactly when P [divides](wiki:Divisor) Q. One direction is clear because P must divide the lcm; the other is because Q is already in both rows and nothing in P's row can be smaller than Q's first number. The test checked all 2,500 pairs of dots and the rule never failed. At the extremes it still works: lcm(1, 17) = 17, and lcm(12, 12) = 12.

## Why every blue dot is a step of the same size

Set P = 4 and Q = 6: the blue dots are 12, 24, 36, ... — each one is a multiple of 12. This is Theorem 2: if a number is in both rows, it is a multiple of the lcm. Split any common multiple by the lcm; the remainder is also in both rows and is smaller than the lcm, so it can only be zero. The test tried every P and Q up to 20 and every number R up to 400, and no exception turned up. The original proof has two small typos in that division step, but the statement itself is true.

A small quirk: the original applet actually puts 3 on the upper dot and 2 on the lower one when it opens, while its page says P = 2 and Q = 3. Since lcm(2, 3) = lcm(3, 2), the blue dots are the same either way; this page follows the page's labelling.

:::tip
Set P = 4 and Q = 8 and watch the first blue dot jump to 8. Then set Q = 6 instead — how does the gap between blue dots change?
:::
