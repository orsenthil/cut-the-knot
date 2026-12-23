---
game: "Several people share a set of things by secret bids: each thing goes to the person who values it most, and cash makes everyone's share fair. There is nothing to win &mdash; see how the money comes out."
howToPlay: Type what each thing is worth to each person, then press Fair shares, First settlement and Final settlement in turn to work out who pays whom.
---

Several people want the same things, and each values them differently. The [method of sealed bids](wiki:Fair_division) settles the sharing with money: things go to whoever wants them most, and the payments even out the shares.

## What counts as a fair share

If player `p` bids `a<sub>ip</sub>` on item `i`, their total for all the items is `&Sigma;<sub>i</sub> a<sub>ip</sub>`. Their fair share is that total divided by the number of players `N`:

> `A<sub>p</sub> = &Sigma;<sub>i</sub> a<sub>ip</sub> / N`

It is the average of their own bids, not of everybody's: it is what they think a fair portion of the whole estate is worth. The table's *Fair-dollar share* row shows it for each player.

## Who gets what, and who owes whom

Each item goes to the highest bidder. When two or more players tie for an item, the applet picks one at random, and says so in the computations. A player's winnings `B<sub>p</sub>` are the bids they won. The difference

> `D<sub>p</sub> = B<sub>p</sub> &minus; A<sub>p</sub>`

is positive when they got more than their fair share (they owe it to the estate) and negative when they got less (the estate owes them). The table's *Owes to (owed by) estate* row shows it.

## Why the surplus is never negative

The total surplus before it is shared out is `&Sigma;<sub>p</sub> D<sub>p</sub>`. The winnings add up to the highest bid for each item, so

> `&Sigma;<sub>p</sub> D<sub>p</sub> = &Sigma;<sub>i</sub> ( h<sub>i</sub> &minus; &Sigma;<sub>p</sub> a<sub>ip</sub> / N )`

where `h<sub>i</sub>` is the highest bid for item `i`. Each bracket is a maximum minus an average, and a maximum is never smaller than the average of the same numbers. So every bracket is at least 0, and the whole sum is too. It is exactly 0 only when, for every item, all the bids are equal. The page at cut-the-knot states this, and the logic test checks it in exact cents over every small bid table: it never went negative, and it was zero exactly when each item's bids were all equal.

## Sharing out the surplus

The surplus `S = &Sigma;<sub>p</sub> D<sub>p</sub> / N` is split equally, so a player's final cash is `D<sub>p</sub> &minus; S`. Adding those over all players gives `&Sigma;D<sub>p</sub> &minus; N&middot;S = 0`: what is paid equals what is received. The computations print the arithmetic, `$4.00-$3.56=$0.44`, and the chart draws the final amounts. The applet shows the surplus after the first settlement, not at the end, because the final payments need it.

## What was checked

The logic test compares this port with a second transcription of the applet's own method &mdash; its currency strings parsed back, its &minus;10000 starting bid, its coin flips &mdash; over every bid table with 2 or 3 players and 2 or 3 items and tiny bids (1,386 tables), and on 400 random larger tables. It also checks the option limits (2 to 40 players and items), the tie rule, and the applet's wording. The applet this page re-implements was made to accompany Peter Tannenbaum's *Excursions in Modern Mathematics* and is reproduced on cut-the-knot with permission from Pearson Education; the code here is written afresh from the method's rules.

:::tip
Give two players the same top bid for one item: the winner is a coin flip, and the computations say so.
:::
