---
game: Share the seats between places fairly, according to how many people live in each one.
howToPlay: Drag a round handle to change how many people a place has. Then make the divisor a little bigger or smaller until the seats add up.
---

Daniel Webster put this way of sharing seats forward in 1832, and Congress adopted it in 1842. The seats go to the states [in proportion](wiki:Apportionment_(politics)) to their populations — but seats come in whole numbers, so the shares have to be rounded somehow.

## Quotas that add up

Divide the total population by the number of seats. That number is the *standard divisor*: `D = total population / seats`. Each state's *standard quota* is its population divided by `D`, and the standard quotas add up to the seat count exactly, because they are the populations scaled by the same factor. With 85, 270 and 86 people and 23 seats, `D` is about 19.17 and the quotas are about 4.43, 14.08 and 4.49.

Round each quota *down* and some seats are left over: the lower quotas here are 4, 14 and 4, adding to 22. There can never be more missing seats than states, since each state loses less than one whole seat by rounding down.

## Rounding to the nearest seat

Webster's idea is to change the divisor a little and round each new quota to the *nearest* whole number, halves rounding up. Lowering the divisor raises every quota, so the rounded total climbs in steps. A state's rounded number rises from `k` to `k + 1` exactly when the divisor reaches `population / (k + 1/2)`. Here state C reaches 4.5 when the divisor falls to `86 / 4.5`, about 19.11, and its rounded quota becomes 5 — the missing seat, giving 4, 14 and 5.

Seen one seat at a time, this is the [Sainte-Laguë](wiki:Sainte-Lagu%C3%AB_method) priority rule: the next seat goes to the state with the largest `population / (seats already held + 1/2)`. Handed out that way, seats are never taken away when the house grows, and a state that grows on its own never loses a seat to that growth.

## When no divisor fits

“Change the divisor until the rounded quotas add up” holds only when the step that reaches the seat count is a single step. Two equal states competing for one seat each cross the halfway point at the same divisor, so their rounded total jumps straight from 0 to 2 and no divisor gives exactly 1. The divisor controls also move in hundredths between 1 and 1000, so an interval that fits can still be out of reach: populations 19, 35 and 18 with 38 seats fit only for divisors between about 1.8919 and 1.8947, which contains no hundredth. With no people at all, every quota is 0 and there is nothing to round.

:::tip
Try two states with equal populations and one seat. Slide the divisor and watch the total jump over 1 — then change a population by one and see a fitting divisor appear.
:::
