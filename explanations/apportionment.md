---
game: Share seats fairly between states, in proportion to how many people live in each one.
howToPlay: Change the divisor and watch the rounded-down column. Try to make it add up to exactly the number of seats.
---

[Apportionment](wiki:Apportionment_(politics)) is sharing a fixed number of seats between states so that bigger populations get more seats. The catch is that seats come in whole numbers, and people rarely divide evenly.

## The standard divisor

Start by asking how many people one seat should stand for. Divide the total population by the number of seats:

> `standard divisor = total population &divide; number of seats`

Each state's standard quota is its population divided by that divisor. The quotas always add up to exactly the number of seats, because they are just the populations rescaled to add up right. But quotas are rarely whole numbers, so they cannot be handed out as they stand.

## Rounding down leaves seats over

Rounding every quota down throws away each state's fractional part. Since every fraction is less than one, the seats left over form a whole number smaller than the number of states. Those spare seats have to go somewhere: Hamilton's method, the [largest remainder method](wiki:Largest_remainder_method), gives them to the states with the biggest fractions first.

## Tuning the divisor

There is another way to use up the spare seats: shrink the divisor. A smaller divisor makes every quota bigger, so the rounded-down column grows step by step. This page lets you tune that divisor yourself and hunt for the values where the column adds up exactly.

That hunt does not always succeed, and this holds only for some populations. Two states with equal populations always have equal quotas, so they always round down to the same number of seats. Share three seats between two equal states and the rounded-down total goes 0, 2, 4, 6&hellip; — it jumps over 3, and no divisor lands on it exactly. Whenever two states cross a whole number at the same divisor, the total can jump by more than one.

## Different rules favour different states

Lowering the divisor and rounding down is Jefferson's method, also known as the [D'Hondt method](wiki:D%27Hondt_method), and it tends to favour large states. Rounding up instead is Adams' method and favours small states; rounding to the nearest whole number is Webster's method. Each rule can be read as its own rounding threshold on the same quota, which is why the same populations can earn a state a different number of seats under different rules.

:::tip
Set two states to the same population and three seats, then slide the divisor down slowly. Watch the total jump from 2 seats to 4 — can you stop it on 3?
:::
