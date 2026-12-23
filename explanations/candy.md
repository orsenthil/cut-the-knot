---
game: candies sit in a circle, and each step every dot shares half of its candies with a neighbour — will all the dots end up the same?
howToPlay: "press \"One step\" and watch. Click the right side of a dot to add 1 and the left side to take 1 away, or focus a dot and use the arrow keys."
---

Candies move round a circle in neat halves, and a teacher tops up any odd pile. The surprise is that the piles still settle down to every dot holding the same number — and the reason is mostly about [parity](wiki:Parity_(mathematics)), even and odd.

## What one step does

Each dot keeps half of its own candies and passes the other half to the dot before it round the circle, so a dot receives half from the dot after it. If a dot's new total is odd, the teacher adds one more candy.

> new number = half of its own number + half of the next dot's number, plus 1 when that total is odd

Halves of odd numbers are rounded down toward zero: half of 7 is 3. With **Symmetric** ticked, each dot instead passes half to *each* neighbour and keeps none, so its new number is half of one neighbour plus half of the other, plus 1 when that total is odd.

## Why the smallest number runs out

Start with even numbers, as Random gives. Every step then keeps all numbers even, because any odd landing total gains 1. The largest number never grows: a new number is the average of two old numbers, rounded up to an even number, so it cannot pass the largest. The smallest number never drops either.

Now watch the smallest value. A dot can still hold that smallest value after a step only when both it and the next dot held it before — otherwise its new number averages in something bigger and lands above the smallest. So each group of smallest dots shrinks by at least one dot per step, until the smallest value rises. It can rise only a limited number of times before it reaches the largest, because the largest never grows. That is why the circle must become all equal after finitely many steps.

## Odd starts, and sharing both ways

Clicking a dot can make its number odd, or even negative. The first step still makes every landing total even, and after that the argument above applies, so one-sided sharing still settles to all equal.

Two-sided sharing is different. With an *even* number of dots, the dots split into two alternating sets, and each set's new numbers come only from the other set. Different numbers can then swap places forever: `0, 10, 0, 10` becomes `10, 0, 10, 0` and back again. This settling holds only when the number of dots is odd: with an odd count, the groups of smallest dots still shrink step by step, the smallest rises, and every dot ends equal.

## Where the extra candies come from

The halves themselves only move candies around, but every odd landing total gains one candy from the teacher, so the total can grow. For example `2, 0, 0` becomes `2, 0, 2` and then `2, 2, 2`: the total grows from 2 to 6. The final common number is at least the starting [average](wiki:Arithmetic_mean) and at most the starting largest number, but it need not equal either.

:::tip
Try `20, 0, 0, 0` one-sided and count the steps, then tick Symmetric with four dots holding `0, 10, 0, 10` and press One step twice. Change the number of dots and see which choices settle.
:::
