---
game: flip every triangle so it points down.
howToPlay: click any M triangles &mdash; they flip together.
---

This is a browser version of Alexander Bogomolny's ["Flipping Items Simultaneously"](https://www.cut-the-knot.org/Curriculum/Arithmetic/FlipThem.shtml), which starts from a specific case: 7 triangles, flipping 4 at a time. However you choose your moves, you can never turn every triangle downward. Try it above with M&nbsp;=&nbsp;4, N&nbsp;=&nbsp;7 &mdash; then read on for why it's hopeless.

## An invariant: the sign of a product

Give every triangle the value +1 when it points up and &minus;1 when it points down, and look at the product &Pi; of all N values. All-up starts at &Pi;&nbsp;=&nbsp;1; the goal, all-down, is &Pi;&nbsp;=&nbsp;(&minus;1)<sup>N</sup>. Flipping a triangle just multiplies &Pi; by &minus;1, so flipping M of them at once multiplies &Pi; by (&minus;1)<sup>M</sup>:

> "If M is even then flipping M triangles does not affect &Pi;."

&Pi; staying fixed forever is exactly the kind of [invariant](wiki:Invariant_(mathematics)) that decides a puzzle before you've made a single move: with N&nbsp;=&nbsp;7 (odd) the target needs &Pi; to flip sign, but an even M can never change it. That's the whole proof that M&nbsp;=&nbsp;4, N&nbsp;=&nbsp;7 is impossible &mdash; and more generally, "when N is odd and M is even, the puzzle is unsolvable."

## When M and N share no factors

Bogomolny credits the general result to a "well known" fact about combining moves of size M until you effectively can flip any single triangle. When M and N are [coprime](wiki:Coprime_integers) (share no common factor), the picture is completely settled:

> "When M and N are mutually prime, the puzzle is solvable wherever M is odd, and unsolvable otherwise."

Try M&nbsp;=&nbsp;3, N&nbsp;=&nbsp;7 (coprime, M odd) and it falls quickly; M&nbsp;=&nbsp;2, N&nbsp;=&nbsp;7 (coprime, M even) never does, for the same parity reason as above.

## The near-total flip: M = N &minus; 1

A cute special case uses [counting combinations](wiki:Binomial_coefficient) directly instead of the parity trick:

> "If M = N &minus; 1, there are C(N, N&minus;1) = N combinations of N&minus;1 elements out of N. Each of N elements enters N&minus;1 of the combinations. Carrying out the flips corresponding to all N combinations will turn each of the N triangles N&minus;1 times, which is an odd number [when N is even]."

So for M&nbsp;=&nbsp;N&minus;1, the puzzle is solvable when N is even and unsolvable when N is odd &mdash; the mirror image of the mutual-primality case above, because now gcd(M,&nbsp;N)&nbsp;=&nbsp;gcd(N&minus;1,&nbsp;N)&nbsp;=&nbsp;1 always, but M's parity runs opposite to N's.

## How many moves does it take?

When a configuration is solvable at all, Bogomolny notes it doesn't take long:

> "For odd N, the problem can always be solved in 3 steps. When N is even, one needs at least 4 moves."

:::tip
Try it yourself: N&nbsp;=&nbsp;7, M&nbsp;=&nbsp;4 never finishes no matter how you play; switch to N&nbsp;=&nbsp;7, M&nbsp;=&nbsp;3 and it's over in three clicks of three triangles each.
:::
