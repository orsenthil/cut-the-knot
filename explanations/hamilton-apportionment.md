---
game: Share seats between states fairly, then give the leftover seats to whoever has the largest fractional claim.
howToPlay: "Change a population or the seat and state counts. Watch the \"Surplus\" column decide who gains a seat."
---

Hamilton's method sounds perfectly fair: give everyone their whole quota, then hand the leftover seats to the largest fractions. It was vetoed in 1791, adopted in 1852, and abandoned in 1911 — because fairness here has unexpected consequences.

## Largest remainders

The standard divisor is total population divided by the number of seats. Each state's quota is its population over that divisor; the quotas add to the seat count exactly. Round each one down and the missing seats are the *surplus*. Because the fractional parts also add to a whole number, there are exactly enough surplus seats to give one to each of the largest remainders. Ties go to the state listed first, as in the applet's scan.

## Three paradoxes

Add a seat to the house and a state can *lose* one — the Alabama paradox. A state whose population grows faster than another's can still lose a seat to it — the population paradox. And admitting a new state can cost every old state a seat — the new-states paradox. None of these is a bug in the arithmetic; they follow from re-rounding the remainders.

## What the check found

The logic test checks three thousand random countries. The leftovers always add to the surplus, the final seats always add to the house, and every state ends within one seat of its exact quota. It also pins down concrete examples of all three paradoxes, so the page's warning is not just a story. Try nudging the seat count by one and watching a "Final" number go down.

:::tip
With three states, can you find a population change where the fastest-growing state is the one that loses a seat?
:::
