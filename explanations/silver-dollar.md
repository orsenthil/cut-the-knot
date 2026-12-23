---
game: you and the computer take turns sliding coins left toward the moneybag on square 0. In the default two-step game, whoever is forced to put the Silver Dollar ($) into square 0 loses because the other player picks it up; tick *Grab dollar* to win immediately by putting it into square 0 yourself.
howToPlay: pick a coin, then pick an empty square to its left (or square 0, which holds any number of coins). A coin cannot jump over another coin.
---

Invented by [John Horton Conway](wiki:John_Horton_Conway), the Silver Dollar Game adds a moneybag and one special coin to [No Silver Dollar](../no-silver-dollar/) (Bogus Nim). The winning strategy still reduces to [Nim](wiki:Nim), with a single twist at the leftmost square.

## The moneybag and active coins

Square 0 is a moneybag that holds any number of coins. Once an ordinary coin drops into square 0, it can never move again and never blocks the next coin from entering square 0. So the position depends only on the *active* coins still standing on squares `1` through `length &minus; 1`.

Just as in Bogus Nim, pair the active coins from the right and count the empty squares inside each pair: `a<sub>k&minus;1</sub> &minus; a<sub>k&minus;2</sub> &minus; 1`, `a<sub>k&minus;3</sub> &minus; a<sub>k&minus;4</sub> &minus; 1`, and so on. When the number of active coins `k` is odd, the leftmost active coin `a<sub>0</sub>` forms one last heap against square 0. Its size is either `a<sub>0</sub>` (treating square 0 as empty) or `a<sub>0</sub> &minus; 1` (treating square 0 as occupied).

## Two-step vs. one-step (Grab dollar)

In the default **two-step** variant, moving the Silver Dollar into square 0 loses immediately because your opponent grabs it on the next turn. Thus square 0 is effectively *occupied* (forbidden) when the Silver Dollar is the leftmost active coin (giving heap size `a<sub>0</sub> &minus; 1`), and *empty* (size `a<sub>0</sub>`) at all other times.

In the **one-step** (*Grab dollar*) variant, whoever puts the Silver Dollar into square 0 wins on the spot. If no active coin sits between square 0 and the Silver Dollar, grab it immediately to win. If exactly one active coin sits between square 0 and the Silver Dollar, moving that blocker into square 0 hands the opponent an instant grab, so square 0 is effectively *occupied* (heap size `a<sub>0</sub> &minus; 1`). With two or more active coins in front of the Silver Dollar, square 0 is again *empty* (size `a<sub>0</sub>`).

## Nim-sum and the computer&rsquo;s play

Combine the heap sizes with bitwise [XOR](wiki:Exclusive_or):

> Nim-sum = heap<sub>1</sub> XOR heap<sub>2</sub> XOR &hellip;

By the [Sprague&ndash;Grundy theorem](wiki:Sprague%E2%80%93Grundy_theorem), a non-grab position is lost for the player to move if and only if this Nim-sum is `0`. Any move that widens a heap is reversible by the opponent sliding the next coin the same distance (or into square 0). We verified this rule exhaustively by exact minimax over all positions with up to 5 coins on boards of up to 10 squares in both variants.

When the Nim-sum is nonzero, the computer shrinks the rightmost heap with the largest `heap &amp; Nim-sum` down to `heap XOR Nim-sum` (matching the applet&rsquo;s selection rule). In the original Java applet, a few leftovers in `IndexValue` and `MakeRightMove` miscounted the leftmost gap once ordinary coins sat in square 0 and double-shifted the Silver Dollar index in one-step mode; this port follows Conway&rsquo;s theorem as stated on the cut-the-knot page.

:::tip
Try 1 counter in two-step mode: slide the Silver Dollar to square 1 and watch the computer be forced to drop it into the moneybag. Then tick *Grab dollar* with 3 counters and try to leave the Silver Dollar two coins back with Nim-sum 0.
:::
