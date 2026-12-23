---
game: Give every player in a vote a weight, say how many votes are needed to win, and find out who really has the power.
howToPlay: "Pick a voting body or make your own table, press Compute, and compare each player's share of the votes with their share of the power."
---

In a weighted vote each player has a number of votes, and a coalition wins once it has enough. But having votes is not the same as having [power](wiki:Weighted_voting): what matters is whether your votes change the result. Two standard ways of measuring that are the [Banzhaf](wiki:Banzhaf_power_index) and the [Shapley&ndash;Shubik](wiki:Shapley–Shubik_power_index) indices, and they do not always agree.

## Two ways to measure power

Write `w₁, …, wₙ` for the weights and `q` for the quota. A player is *critical* in a winning coalition when taking them out makes it lose; a player of weight 0 is a dummy, never critical anywhere (the instructions ask for a positive weight, but the applet's table accepts 0, and so does this page). The Banzhaf power of player `i` is the number of coalitions where they are critical, divided by that number summed over all players.

Shapley&ndash;Shubik looks at orders instead of coalitions: the players join one at a time, and the *pivotal* player is the one who first pushes the total to `q`. Every order has exactly one pivotal player, so the pivotal counts add up to `n!`, and player `i`'s power is their count divided by `n!`.

## Counting without listing every coalition

There are `2ⁿ` coalitions and `n!` orders: for the 51 players of the Electoral College, `2⁵¹` (about 2.25 quadrillion) coalitions and `51!` (about 1.55 &times; 10⁶⁶) orders. The trick is a [generating function](wiki:Generating_function). For player `i`, multiply `(1 + x^wⱼ)` over all the other players. A term picks from each bracket either `1` (that player stays out) or `x^w` (that player joins), so the coefficient of `x^s` is exactly the number of coalitions of the others with `s` votes. Player `i` is critical exactly when `q - wᵢ &le; s &lt; q`, so adding those coefficients gives their Banzhaf count. Only powers below `q` matter, so the work is roughly `n &times; n &times; q`, not `2ⁿ`.

## Why the orders need a second variable

For Shapley&ndash;Shubik the *size* of the coalition matters too. If `k` players join before `i`, then `i` is pivotal in `k! (n - 1 - k)!` orders: arrange the `k` before and the rest after. So keep a table of coefficients `c[k][s]` of `y^k x^s` in the product of `(1 + y&middot;x^w)`. The pivotal count of `i` is then `∑ₖ k!(n-1-k)! · ∑ₛ c[k][s]` over `q - wᵢ &le; s &lt; q`. The applet computes players of equal weight once, since their rows are identical.

## What the numbers say

In the [UN Security Council](wiki:United_Nations_Security_Council) (quota 39 of 45 votes, five permanent members with 7 votes and ten with 1), a permanent member has Shapley&ndash;Shubik power `421/2145 &asymp; 19.63%` and a non-permanent member `4/2145 &asymp; 0.19%`, about 105 times less. Under Banzhaf the same two are `848/5080 &asymp; 16.69%` and `84/5080 &asymp; 1.65%`, only about ten times less. Both indices are honest; they weight majorities differently, because a winning coalition counts once for Banzhaf but as many times as there are orders that build it for Shapley&ndash;Shubik.

The checks behind this page count every coalition and every order for small systems and compare them with both indices, and compare the polynomial step with a second transcription of the applet's own code. If no coalition can reach the quota, the applet's Banzhaf column divides 0 by 0 and shows `NaN`; this page shows 0% instead.

:::tip
Open the Security Council and switch between the two indices: the ten non-permanent members come out very differently. Then pick the European Union (2007) and raise the quota to see who loses all their power.
:::
