---
game: Students in a circle split their candies into two piles, throw away any odd leftover, and pass one pile on &mdash; will everyone end up with the same number?
howToPlay: Press One Step to pass the piles round. Tick Symmetric to pass a pile to each neighbour instead, click the right or left side of a number to add or take away one candy, and try other numbers of students.
---

Nobody keeps their own candies, yet the numbers end up shared out fairly. Each step throws away every odd leftover, so the total can only fall &mdash; and somehow it stops falling exactly when everyone is equal.

## One step, in numbers

Write `a` for a holding and `floor(a/2)` for half of it rounded down. In the one-way version a student keeps `floor(a/2)` of their own candies and receives `floor(b/2)` from the student after them, where `b` is that student's holding. So each new holding is `floor(a/2) + floor(b/2)`. In the symmetric version nobody keeps anything: a new holding is half of the left neighbour's candies plus half of the right neighbour's, again rounded down each time.

## Odd candies disappear

Look only at [parity](wiki:Parity_(mathematics)), even or odd. A holding of `a` candies leaves `2 * floor(a/2)` in the two piles, so exactly the odd holdings lose one candy &mdash; the thrown-away leftover. Adding over the whole circle, the very next total is the old total minus the number of odd holdings. Candies are never made in this version, only dropped. That is why the finishing number need not be the average: starting from `10, 0, 0, 0` the circle ends at all zeros, not at an average of two and a half.

## Why the one-way circle settles

Watch the largest holding, say `M`, and let [an invariant](wiki:Invariant_(mathematics)) do the work: the largest holding can never go up, because a new holding is two rounded-down halves of old holdings. If `M` is odd, the next largest is at most `M - 1` straight away. If `M` is even, a new holding of `M` needs both of its ingredients to be `M`, so a run of students holding `M` loses one student from the end of the run each step. Unless everybody holds `M`, that run runs out within one trip round the circle and the largest holding drops. A largest holding that keeps dropping, and cannot drop below zero, must stop dropping while everybody still differs &mdash; which it cannot do. So the holdings all match after finitely many steps. If that matching number is odd, everyone drops one more candy together and then stays put: unchanged circles are exactly the all-equal, all-even ones.

## The symmetric version, and even circles

Giving a pile to each neighbour changes the story. With an odd number of students it still settles: sharing with neighbours mixes parcels around the whole circle, since stepping from student to student visits everyone. With an even number of students it need not. The circle splits into two alternating sets, and each new holding on one set is built only from holdings on the other set. Start symmetric sharing from `2, 0, 2, 0` and it simply swaps with `0, 2, 0, 2` forever, a [loop](wiki:Periodic_sequence) of length 2. This holds only for the symmetric version with an even number of students: the one-way version always finishes with everyone equal.

:::tip
Try the one-way version with three students and a single pile of 21 candies, and watch how low the finishing number is. Then tick Symmetric with four students and make `2, 0, 2, 0` by hand to see the loop that never settles.
:::
